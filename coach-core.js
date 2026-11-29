(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.CoachCore=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').replace(/[^a-z0-9.,× ]/g,' ').replace(/\s+/g,' ').trim();
const catalog=[
 ['db-bench','Développé couché haltères','pectoraux','haltères','per_dumbbell',['dc halteres','dev couche halteres','developpe couche aux halteres']],
 ['bench','Développé couché barre','pectoraux','barre','total',['dc','dev couche','developpe couche']],
 ['db-incline','Développé incliné haltères','pectoraux','haltères','per_dumbbell',['developpe incline halteres','dev incline','incline halteres']],
 ['shoulder','Développé épaules machine','épaules','machine','machine',['developpe epaules','shoulder press']],
 ['lateral','Élévations latérales','épaules','haltères','per_dumbbell',['elevations laterales','laterales']],
 ['triceps','Extension triceps','triceps','poulie','machine',['extension triceps','triceps poulie']],
 ['pulldown','Tirage vertical','dos','poulie','machine',['tirage vertical','lat pulldown']],
 ['row','Rowing poulie','dos','poulie','machine',['rowing poulie','tirage horizontal']],
 ['curl','Curl biceps','biceps','haltères','per_dumbbell',['curl biceps','curl']],
 ['press','Presse à cuisses','quadriceps','machine','machine',['presse a cuisses','presse']],
 ['squat','Squat barre','quadriceps','barre','total',['squat']],
 ['leg-curl','Leg curl','ischios','machine','machine',['leg curl']],
 ['hip','Hip thrust','fessiers','barre','total',['hip thrust']],
 ['chest-machine','Développé poitrine machine','pectoraux','machine','machine',['developpe poitrine machine']]
].map(([id,name,muscle,equipment,loadType,aliases])=>({id,name,muscle,equipment,loadType,aliases:[norm(name),...aliases]}));
const plans={Push:['db-bench','db-incline','shoulder','lateral','triceps'],Pull:['pulldown','row','curl'],Legs:['squat','press','leg-curl','hip'],A:['pulldown','db-incline','press','lateral','leg-curl','curl'],B:['row','chest-machine','hip','lateral','triceps'],C:['pulldown','shoulder','db-incline','lateral','curl','triceps']};
const empty=()=>({version:2,revision:0,workouts:[],audit:[],receipts:{},lastExercise:null});
const find=id=>catalog.find(e=>e.id===id);
const active=s=>s.workouts.find(w=>w.status==='active');
function resolve(text){const n=norm(text);const matches=catalog.flatMap(e=>e.aliases.filter(a=>(' '+n+' ').includes(' '+a+' ')).map(a=>({e,len:a.length}))).sort((a,b)=>b.len-a.len);return matches[0]?.e}
const volume=w=>w.exercises.reduce((sum,e)=>sum+e.sets.reduce((n,s)=>n+s.load*s.reps*(find(e.exerciseId)?.loadType==='per_dumbbell'?2:1),0),0);
function validate(a){
 if(!a||typeof a!=='object'||Array.isArray(a))throw Error('Action invalide.');
 const fields={start_workout:['type','date'],suggest_workout:['type'],add_exercise:['exerciseId'],log_sets:['exerciseId','sets'],update_set:['exerciseId','index','reps','load'],delete_set:['exerciseId','index'],finish_workout:[],get_workout_history:[],get_exercise_progress:['exerciseId'],undo:[]};
 if(!Object.hasOwn(fields,a.typeName)||Object.keys(a).some(k=>k!=='typeName'&&!fields[a.typeName].includes(k)))throw Error('Paramètres inattendus.');
 if(['start_workout','suggest_workout'].includes(a.typeName)&&!Object.hasOwn(plans,a.type))throw Error('Choisis Push, Pull, Legs, A, B ou C.');
 if(a.date&&(!/^\d{4}-\d{2}-\d{2}$/.test(a.date)||new Date(a.date).toISOString().slice(0,10)!==a.date))throw Error('Date invalide.');
 if(fields[a.typeName].includes('exerciseId')&&!find(a.exerciseId))throw Error('Exercice inconnu : précise la variante.');
 const range=(v,min,max,int=false)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&(!int||Number.isInteger(v));
 const set=s=>s&&Object.keys(s).length===2&&range(s.load,0,600)&&range(s.reps,1,100,true);
 if(a.typeName==='log_sets'&&(!Array.isArray(a.sets)||!a.sets.length||a.sets.length>20||!a.sets.every(set)))throw Error('Séries invalides : charge de 0 à 600 kg, 1 à 100 répétitions.');
 if(['update_set','delete_set'].includes(a.typeName)&&!range(a.index,0,19,true))throw Error('Numéro de série invalide.');
 if(a.typeName==='update_set'&&((a.reps===undefined&&a.load===undefined)||(a.reps!==undefined&&!range(a.reps,1,100,true))||(a.load!==undefined&&!range(a.load,0,600))))throw Error('Correction invalide.');
 return a;
}
function execute(state,action,{id,now=new Date().toISOString(),expectedRevision=state.revision}={}){
 validate(action);if(typeof id!=='string'||!/^[a-zA-Z0-9-]{1,100}$/.test(id))throw Error('Identifiant de requête requis.');
 if(Object.hasOwn(state.receipts,id)){if(state.receipts[id]!==JSON.stringify(action))throw Error('Identifiant déjà utilisé.');return state}
 if(expectedRevision!==state.revision)throw Error('La séance a changé. Actualise avant de réessayer.');
 const s=JSON.parse(JSON.stringify(state)),a=action,w=active(s),before=JSON.parse(JSON.stringify({workouts:s.workouts,lastExercise:s.lastExercise}));
 if(a.typeName==='suggest_workout'||a.typeName==='get_workout_history'||a.typeName==='get_exercise_progress')return s;
 if(a.typeName==='start_workout'){
  if(w)throw Error('Une séance est déjà ouverte. Termine-la avant d’en commencer une autre.');
  s.workouts.push({id,kind:a.type,date:a.date||now.slice(0,10),startedAt:now,status:'active',exercises:plans[a.type].map(exerciseId=>({exerciseId,planned:3,sets:[]}))});
 }else if(a.typeName==='undo'){
  const entry=[...s.audit].reverse().find(e=>!e.undone&&e.before);if(!entry)throw Error('Aucune action à annuler.');
  s.workouts=entry.before.workouts;s.lastExercise=entry.before.lastExercise;entry.undone=true;
 }else{
  if(!w)throw Error('Commence une séance avant d’enregistrer des séries.');
  let e=w.exercises.find(e=>e.exerciseId===a.exerciseId);
  if(['log_sets','add_exercise'].includes(a.typeName)&&!e){e={exerciseId:a.exerciseId,planned:3,sets:[]};w.exercises.push(e)}
  if(a.typeName==='log_sets'){if(e.sets.length+a.sets.length>20)throw Error('Maximum 20 séries par exercice.');e.sets.push(...a.sets);s.lastExercise=a.exerciseId}
  if(a.typeName==='add_exercise')s.lastExercise=a.exerciseId;
  if(['update_set','delete_set'].includes(a.typeName)){
   if(!e?.sets[a.index])throw Error('Cette série n’existe pas.');
   if(a.typeName==='delete_set')e.sets.splice(a.index,1);else{if(a.reps!==undefined)e.sets[a.index].reps=a.reps;if(a.load!==undefined)e.sets[a.index].load=a.load}s.lastExercise=a.exerciseId;
  }
  if(a.typeName==='finish_workout'){
   if(!w.exercises.some(e=>e.sets.length))throw Error('Aucune série enregistrée.');
   w.status='finished';w.finishedAt=now;w.duration=Math.max(0,Math.round((Date.parse(now)-Date.parse(w.startedAt))/60000));w.volume=volume(w);
  }
 }
 s.revision++;s.receipts[id]=JSON.stringify(a);s.audit.push({id,at:now,action:a,before:JSON.parse(JSON.stringify(before))});
 // Keep bounded undo snapshots; receipts remain durable for duplicate protection.
 s.audit.slice(0,-20).forEach(e=>delete e.before);return s;
}
function interpret(message,s){
 const n=norm(message),w=active(s),e=resolve(n),current=e?.id||s.lastExercise;
 const result=(action,reply)=>({action,reply});
 if(/douleur|blessure|mal au|mal a /.test(n))return result(null,'Arrête le mouvement douloureux. Je ne peux pas diagnostiquer une blessure. Adapte la séance et demande un avis professionnel si nécessaire.');
 if(/historique|dernieres seances/.test(n))return result({typeName:'get_workout_history'},'Voici tes séances enregistrées.');
 if(/progress|record/.test(n)&&e)return result({typeName:'get_exercise_progress',exerciseId:e.id},'Voici les performances enregistrées pour cet exercice.');
 if(/termin|fini|clotur/.test(n))return result({typeName:'finish_workout'},'Clôturer la séance ? Les exercices sans séries resteront signalés comme non renseignés.');
 const type=Object.keys(plans).find(t=>new RegExp('\\b'+t.toLowerCase()+'\\b').test(n));
 if(type&&!/\d/.test(n))return result({typeName:'start_workout',type},`Je propose une séance ${type} : ${plans[type].map(id=>find(id).name).join(', ')}. Adapte les charges à ta technique et à ta récupération. Valide pour la démarrer.`);
 if(/tirage poulie/.test(n)&&!e)return result(null,'Quel tirage : vertical ou horizontal (rowing) ?');
 if(/corrig|modifi|supprim/.test(n)){
  if(!current)return result(null,'Quel exercice veux-tu corriger ?');
  const index=/premiere|1ere/.test(n)?0:/deuxieme|2e/.test(n)?1:/troisieme|3e/.test(n)?2:(n.match(/serie (\d+)/)?.[1]||0)-1;
  if(index<0)return result(null,'Quel numéro de série veux-tu modifier ?');
  if(/supprim/.test(n))return result({typeName:'delete_set',exerciseId:current,index},'Supprimer cette série ?');
  const reps=n.match(/(\d+)\s*(?:reps?|repetitions?)/),load=n.match(/(\d+(?:[.,]\d+)?)\s*kg/);
  if(!reps&&!load)return result(null,'Précise les répétitions ou la charge à corriger.');
  return result({typeName:'update_set',exerciseId:current,index,...(reps?{reps:+reps[1]}:{}),...(load?{load:+load[1].replace(',','.')}:{})},'Vérifie cette correction avant de l’appliquer.');
 }
 if(!current)return result(null,'Indique l’exercice et ses séries, par exemple « DC haltères 3x10 à 26 kg », ou démarre une séance Push, Pull ou Legs.');
 const sets=[];let m;
 const varied=/(\d+)\s*(?:reps?|repetitions?)\s*a\s*(\d+(?:[.,]\d+)?)\s*(?:kg)?/g;
 while((m=varied.exec(n)))sets.push({reps:+m[1],load:+m[2].replace(',','.')});
 if(!sets.length){
  const compact=n.match(/(\d+)\s*[x×]\s*(\d+)\s*(?:a\s*)?(\d+(?:[.,]\d+)?)/),count=n.match(/(\d+)\s*series?/),rep=n.match(/(\d+)\s*(?:reps?|repetitions?)/),load=n.match(/(\d+(?:[.,]\d+)?)\s*kg/);
  let l=load?+load[1].replace(',','.'):null;
  if(/meme poids/.test(n)){const prev=[...s.workouts].reverse().flatMap(x=>x.exercises).find(x=>x.exerciseId===current&&x.sets.length);l=prev?.sets.at(-1)?.load??null}
  if(compact){if(+compact[1]>20)return result(null,'Maximum 20 séries.');for(let i=0;i<+compact[1];i++)sets.push({reps:+compact[2],load:+compact[3].replace(',','.')})}
  else if(rep&&l!==null){if(count&&+count[1]>20)return result(null,'Maximum 20 séries.');for(let i=0;i<+(count?.[1]||1);i++)sets.push({reps:+rep[1],load:l})}
 }
 if(!sets.length)return result(null,'Précise la charge en kg et les répétitions. Pour reprendre une charge, dis « même poids que la dernière fois ».');
 if(!w)return result(null,'Commence une séance (par exemple « Aujourd’hui je fais push »).');
 const action={typeName:'log_sets',exerciseId:current,sets};try{validate(action)}catch(err){return result(null,err.message)}
 return result(action,`${find(current).name} : ${sets.map(x=>`${x.load} kg × ${x.reps}`).join(' · ')}. Charge ${find(current).loadType==='per_dumbbell'?'par haltère':find(current).loadType==='machine'?'affichée sur la machine':'totale, barre comprise'}. Confirmer ?`);
}
return {catalog,plans,empty,find,active,resolve,volume,validate,execute,interpret,norm};
});
