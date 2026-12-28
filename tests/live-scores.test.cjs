const fs=require("fs"),vm=require("vm"),assert=require("assert"),path=require("path");
const root=path.resolve(__dirname,"..");
function load(file,globals){vm.createContext(globals);const s=fs.readFileSync(path.join(root,file),"utf8").replace("export default async function handler","async function handler");vm.runInContext(s,globals);return globals}
function response(){return {code:null,data:null,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(x){this.data=x;return x}}}
const env={LIVE_SEASON:"2027",ESPN_S2:"test",SWID:"test"};
async function testBoxscore(){
let payloads=[],index=0;const meta={status:{currentMatchupPeriod:16},schedule:[{matchupPeriodId:15},{matchupPeriodId:16}],teams:[]};
const c=load("api/boxscore.js",{process:{env},URLSearchParams,fetch:async()=>({ok:true,json:async()=>payloads[index++]})});
async function check(week,winner,home,expected,season=2027){payloads=[meta,{schedule:[{matchupPeriodId:week,winner,home,away:{teamId:13,totalPoints:0,totalPointsLive:80.95}}]}];index=0;const r=response();await c.handler({query:{week,season}},r);assert.equal(r.code,200);assert.equal(r.data.matchups[0].homeScore,expected);assert.equal(r.data.matchups[0].boxscore.home.score,expected);assert.equal(r.headers["Cache-Control"],"no-store")}
await check(16,"UNDECIDED",{teamId:12,totalPoints:0,totalPointsLive:88.6},88.6);
await check(16,"UNDECIDED",{teamId:12,totalPoints:40,totalPointsLive:0,rosterForCurrentScoringPeriod:{appliedStatTotal:23}},0);
await check(16,"UNDECIDED",{teamId:12,totalPoints:0,rosterForCurrentScoringPeriod:{appliedStatTotal:80.95}},80.95);
await check(16,"UNDECIDED",{teamId:12,totalPoints:0,rosterForCurrentScoringPeriod:{entries:[{lineupSlotId:0,appliedStatTotal:12.5},{lineupSlotId:2,appliedStatTotal:4.5},{lineupSlotId:20,appliedStatTotal:99}]}},17);
await check(16,"HOME",{teamId:12,totalPoints:100.2,totalPointsLive:88.6},100.2);
await check(15,"UNDECIDED",{teamId:12,totalPoints:101,totalPointsLive:88.6},101);
await check(16,"UNDECIDED",{teamId:12,totalPoints:101,totalPointsLive:88.6},101,2026);
await check(16,"UNDECIDED",{teamId:12,totalPoints:70},70);await check(16,"UNDECIDED",{teamId:12},null);
}
async function testLive(){
const data={status:{currentMatchupPeriod:16},teams:[],members:[],settings:{},schedule:[{id:1,matchupPeriodId:16,winner:"UNDECIDED",home:{teamId:12,totalPoints:0,totalPointsLive:88.6},away:{teamId:13,totalPoints:0,rosterForCurrentScoringPeriod:{appliedStatTotal:80.95}}},{id:2,matchupPeriodId:16,winner:"HOME",home:{teamId:12,totalPoints:100,totalPointsLive:88},away:{teamId:13,totalPoints:90}},{id:3,matchupPeriodId:15,winner:"HOME",home:{teamId:12,totalPoints:111,totalPointsLive:99},away:{teamId:13,totalPoints:90}}]};
const c=load("api/live.js",{process:{env},URLSearchParams,fetch:async()=>({ok:true,json:async()=>data})});
const r=response();await c.handler({query:{season:2027}},r);assert.equal(r.code,200);assert.equal(r.data.matchups[0].homeScore,88.6);assert.equal(r.data.matchups[0].awayScore,80.95);assert.equal(r.data.matchups[1].homeScore,100);assert.equal(r.data.completedMatchups[0].homeScore,111);
const old=response();await c.handler({query:{season:2026}},old);assert.equal(old.data.matchups[0].homeScore,0);
}
async function testFollow(){
let current=16,urls=[],change,status;const area={innerHTML:"",className:""},picker={addEventListener(type,fn){if(type==="change")change=fn}};
const c=load("live-2026-enhancements.js",{document:{getElementById:()=>true,querySelector:()=>null,querySelectorAll:()=>[]},$:s=>s==="#liveArea"?area:s==="#liveWeekPick"?picker:null,setHeader:()=>{},setStatus:(s,t)=>{status=t},metric:()=>"",esc:String,table:()=>"",fetch:async url=>{urls.push(url);const week=Number((url.match(/week=(\d+)/)||[])[1])||current;const data=url==="/api/live"?{season:2027,currentWeek:current,standings:[],injuries:[],transactions:[],rosters:[],draftPicks:[]}:{currentWeek:current,selectedWeek:week,availableWeeks:[15,16,17,18,19],matchups:[]};return {ok:true,json:async()=>data}}});
await c.refreshLive();assert.equal(status,"good");assert.equal(urls[1],"/api/boxscore");
current=17;urls=[];await c.refreshLive();assert.equal(urls[1],"/api/boxscore");assert.equal(vm.runInContext("liveSelectedWeek",c),17);
urls=[];await change({target:{value:"16"}});assert.equal(urls[1],"/api/boxscore?week=16");
current=18;urls=[];await c.refreshLive();assert.equal(urls[1],"/api/boxscore?week=16");assert.equal(vm.runInContext("liveSelectedWeek",c),16);
urls=[];await change({target:{value:"18"}});assert.equal(urls[1],"/api/boxscore");current=19;urls=[];await c.refreshLive();assert.equal(urls[1],"/api/boxscore");assert.equal(vm.runInContext("liveSelectedWeek",c),19);
}
(async()=>{await testBoxscore();await testLive();await testFollow();console.log("PASS live score and week-follow regression tests")})().catch(e=>{console.error(e);process.exit(1)});
