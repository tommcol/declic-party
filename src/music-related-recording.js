// Only a single eligible counterpart, with independently matching recording identifiers.
export async function prepareRelatedRecording(library,assistant,item,result,allowed,metadata){
 const candidates=result.versions.filter(v=>v.kind===(result.sourceIsCover?'related':'cover'));
 if(!item.isrc||candidates.length!==1)return {status:'review'};
 const v=candidates[0];
 if(v.title.length+v.artist.length+1>180)return {status:'review'};
 const proof=await assistant.musicBrainzVerification({...v,recordingMbid:v.recordingId});
 if(!allowed())return null;
 const isrc=proof?.isrc;
 if(!proof?.trusted||proof.recordingMbid!==v.recordingId||!/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(isrc||'')||isrc===item.isrc)return {status:'review'};
 const candidate=await library.musicRelationCandidate(v.title,v.artist,isrc);
 if(!allowed())return null;
 if(candidate.status==='blocked')return {status:'review'};
 if(candidate.status==='existing')return {status:'existing',id:candidate.id};
 const hit=await metadata({title:v.title,artist:v.artist,isrc},new Map(),undefined,{strictEdition:true});
 if(!allowed())return null;
 if(!hit?.providerId||hit.isrc!==isrc||hit.editionAmbiguous||hit.staleReference)return {status:'review'};
 const imported=await library.importDiscoveredTracks([{...hit,title:v.title,artist:v.artist}]);
 const row=imported?.results?.find(r=>r.status==='added'||r.status==='linked');
 if(!row?.id)return {status:'review'};
 return {status:'added',id:row.id};
}
