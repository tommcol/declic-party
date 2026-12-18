// One import per page. All callers share the pending promise, including a
// reconnect during loading. Failed versioned imports require a fresh page.
export function createDeferredModule(importer){
 let value,status='idle',pending;
 return {
  get value(){return value;},
  get status(){return status;},
  load(){
   if(!pending){
    status='loading';
    pending=Promise.resolve().then(importer).then(module=>{value=module;status='ready';return module;},error=>{status='failed';throw error;});
   }
   return pending;
  }
 };
}
