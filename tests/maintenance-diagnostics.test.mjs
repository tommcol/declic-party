import test from 'node:test';
import assert from 'node:assert/strict';
import {createDiagnostics} from '../local/diagnostics.mjs';
import {byteRange,requestURL,isLocalRecoveryPeer} from '../local/http.mjs';
import {createInterfaceDiagnostics,diagnosticDownload} from '../public/diagnostic-report.js';

test('Diagnostic borné, agrégé et sans données arbitraires',()=>{
 let now=100000;
 const d=createDiagnostics({capacity:3,clock:()=>now});
 d.record('secret password /media/mp3');
 d.record('server-start');
 d.record('http-invalid');d.record('http-invalid');
 now+=12000;d.record('network-error');d.record('media-missing');
 const report=d.report([{connections:3,tv:1,pending:2,queueMax:7,secret:'token'},{connections:4,tv:2,pending:1,queueMax:5}]);
 assert.equal(report.events.length,3);
 assert.equal(report.counts['http-invalid'],2);
 assert.equal(report.events[0].count,2);
 assert.equal(report.network.connections,7);
 assert.equal(report.network.tv,3);
 assert.equal(report.network.queueMax,7);
 assert.equal(report.network.pending,3);
 assert.doesNotMatch(JSON.stringify(report),/password|secret|token|\/media\/mp3/);
 report.events[0].count=99;
 assert.equal(d.report().events[0].count,2);
});
test('Validation HTTP et plages binaires communes',()=>{
 assert.deepEqual(byteRange('bytes=0-5',10),{start:0,end:5});
 assert.deepEqual(byteRange('bytes=-3',10),{start:7,end:9});
 assert.deepEqual(byteRange('bytes=5-',10),{start:5,end:9});
 assert.deepEqual(byteRange('bytes=5-500',10),{start:5,end:9});
 for(const value of ['bytes=-0','bytes=10-','bytes=3-2','bytes=','bytes=0-1,3-4','bytes=0-9999999999999999999999','bytes=-9999999999999999999999'])assert.equal(byteRange(value,10),null,value);
 for(const url of ['//bad','/foo%','/foo#bad','/foo\\bad','/foo bar'])assert.throws(()=>requestURL({headers:{host:'localhost:3000'},url}));
 assert.equal(requestURL({headers:{host:'localhost:3000'},url:'/join?x=1'}).pathname,'/join');
 assert.equal(isLocalRecoveryPeer('::ffff:192.168.1.1'),true);
 assert.equal(isLocalRecoveryPeer('8.8.8.8'),false);
});
test('Les erreurs navigateur sont comptées sans message ou URL',()=>{
 const win=new EventTarget();
 const snapshot=createInterfaceDiagnostics(win);
 win.dispatchEvent(new Event('error'));
 win.dispatchEvent(new Event('unhandledrejection'));
 win.dispatchEvent(new Event('offline'));
 assert.deepEqual(snapshot(),{script:1,promise:1,resource:0,offline:1});
});

test('Export : fichier JSON du rapport et libération du lien local',async()=>{
 let blob,clicked=false,removed=false,revoked=false;
 const link={click(){clicked=true;},remove(){removed=true;}};
 const doc={createElement(tag){assert.equal(tag,'a');return link;},body:{append(value){assert.equal(value,link);}}};
 const url={createObjectURL(value){blob=value;return 'blob:test';},revokeObjectURL(value){assert.equal(value,link.href);revoked=true;}};
 diagnosticDownload({schema:1,events:[]},{document:doc,URL:url});
 assert.equal(link.download,'declic-diagnostic.json');
 assert.equal(clicked,true);assert.equal(removed,true);
 assert.deepEqual(JSON.parse(await blob.text()),{schema:1,events:[]});
 await new Promise(resolve=>setTimeout(resolve,1050));
 assert.equal(revoked,true);
});
