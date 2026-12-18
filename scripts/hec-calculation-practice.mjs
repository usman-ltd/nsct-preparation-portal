// Original worked numerical variants. One family per HEC paper prevents repeated drills.
// Usage: node scripts/hec-calculation-practice.mjs > calculation-rows.txt
const rows=[];
function add(subject,family,stem,answer,distractors,why){
  const options=[answer,...distractors].map(String);
  if(new Set(options).size!==4) throw new Error("Ambiguous options in "+family+": "+options);
  rows.push([subject,"apply",stem,...options,why,family].join("|"));
}
for(let i=0;i<8;i++){
  let n=6+i,a=2+i%3,b=3+i%4;
  add("prog","nested-counter",`In Python, total starts at 0. For i in range(${n}), add ${a} if i is even and ${b} otherwise. What is total?`,Math.ceil(n/2)*a+Math.floor(n/2)*b,[n*a,n*b,Math.ceil(n/2)*a+Math.floor(n/2)*b+n].map((x,k,arr)=>x===Math.ceil(n/2)*a+Math.floor(n/2)*b||arr.indexOf(x)<k?Math.ceil(n/2)*a+Math.floor(n/2)*b-(k+1):x),`There are ${Math.ceil(n/2)} even and ${Math.floor(n/2)} odd iterations; multiply each count by its increment.`);
  let nrows=8+i, match=2+i%4, unmatched=nrows-match, fan=2+i%3;
  add("db","outer-join-count",`A LEFT JOIN preserves ${nrows} left rows: ${match} each match ${fan} right rows and the rest match none. How many result rows are produced?`,match*fan+unmatched,[match*fan,match*fan===nrows?nrows-1:nrows,match*fan+nrows],`The matching keys produce ${match*fan} rows and each of the ${unmatched} unmatched left rows appears once.`);
  let bins=8+i*2,filled=2+i;
  add("ds","hash-load",`An open-addressed hash table has ${bins} slots and ${filled} live entries. Which expression gives its current load factor?`,`${filled}/${bins}`,[`${bins}/${filled}`,`${bins-filled}/${bins}`,`${filled}/${bins-filled}`].map((x,k)=>x===`${filled}/${bins}`?`${filled+1}/${bins}`:x),`The load factor is the number of occupied slots divided by all available slots.`);
  let size=16*2**i,log=Math.log2(size);
  add("algo","binary-interval-halving",`An algorithm exactly halves an active range of ${size} elements each step. How many halvings leave a single element?`,log,[log-1,log+1,log+2],`Because ${size} equals 2 raised to ${log}, exactly ${log} halvings leave one element.`);
  let tp=24+3*i,ap=tp+6+i,wrong=4+2*i;
  add("ai","recall-ratio",`A classifier finds ${tp} true positives, misses ${ap-tp} actual positives, and flags ${wrong} false positives. Which expression is its recall?`,`${tp}/${ap}`,[`${tp}/${tp+wrong}`,`${ap-tp}/${ap}`,`${ap}/${tp}`].map((x,k)=>x===`${tp}/${ap}`?`${tp}/${ap+1+k}`:x),`Recall is true positives divided by all actual positives: ${tp} out of ${ap}.`);
  let r=2+i, bytes=1000*r*(4+i%3)/8;
  add("net","serialization-us",`On a ${r} Mb/s link, how many microseconds are needed to place a ${bytes}-byte frame on the wire? Ignore overhead and delay.`,1000*(4+i%3),[500*(4+i%3),2000*(4+i%3),125*(4+i%3)],`Convert ${bytes} bytes to bits, divide by ${r} million bits/s, then convert seconds to microseconds.`);
  let bit=9+i,index=2+i%4,delta=5+i,address=index*2**bit+delta;
  add("os","virtual-page-number",`With a ${bit}-bit page offset, what is the virtual page number for byte address ${address}?`,index,[index-1,index+1,index+2],`Divide the byte address by the page size of ${2**bit} bytes and round down.`);
  let sets=2**(i%4+2),lines=sets*(2+i%2),lineSize=16*2**(i%3);
  add("arch","cache-data-capacity",`A cache has ${sets} sets, ${lines/sets} ways per set and ${lineSize} bytes per cache line. Its data capacity excludes tags. How many bytes is it?`,lines*lineSize,[sets*lineSize,lines*lineSize-lineSize,lines*lineSize+lineSize],`Multiply the set count by ways per set and by bytes in each line.`);
  let m=10+i,tt=2+i%3,seq=m*tt,parallel=m+tt+1;
  add("pdc","parallel-measured-speedup",`A job takes ${seq} seconds on one worker and ${parallel} seconds using several workers. Which ratio is its measured speedup?`,`${seq}/${parallel}`,[`${parallel}/${seq}`,`${seq-parallel}/${parallel}`,`${seq}/${seq+parallel}`],`Measured speedup is the single-worker runtime divided by the parallel runtime.`);
  let bound=2+i,nBits=bound+1;
  add("automata","bounded-string-count",`Over a binary alphabet, how many strings have exactly ${nBits} symbols and begin with 0?`,2**bound,[2**(bound-1),2**(bound+1),2**bound-1],`The first symbol is fixed and the other ${bound} positions each have two choices.`);
  let h=i+2,t=i+4,eh=h+4;
  add("quality","boundary-case-selection",`A valid input is an integer from ${t} through ${t+eh}, inclusive. Which set explicitly tests the lower boundary and its two neighbors?`,`${t-1}, ${t}, ${t+1}`,[`${t}, ${t+1}, ${t+2}`,`${t-3}, ${t-2}, ${t-1}`,`${t+eh-1}, ${t+eh}, ${t+eh+1}`],`The lower boundary is ${t}; one value below, one at it and one above exercise both sides.`);
  let order=5+i,states=2**order;
  add("logic","counter-state-count",`How many distinct states can an unrestricted ${order}-bit unsigned binary counter represent?`,states,[states/2,states-1,2*states],`Each bit has two states, giving 2 raised to the number of bits possible patterns.`);
  let w=4+i, kernel=i%3+2, stride=i%2+1, pad=i%2;
  const conv=Math.floor((w+2*pad-kernel)/stride)+1;
  add("deep","convolution-width",`A 1-D convolution takes width ${w}, kernel ${kernel}, stride ${stride}, and zero padding of ${pad} per side. What is its output width?`,conv,[conv-1,conv+1,conv+2],`Apply floor((input width + 2 × padding − kernel width) / stride) + 1.`);
  let frame=15+i,seconds=2+i%3,fr=frame*seconds;
  add("videoproduction","video-frame-count",`A constant-rate clip runs for exactly ${seconds} seconds at ${frame} frames per second. How many frames does it contain?`,fr,[fr-frame,fr+frame,fr+seconds],`Frames per second multiplied by seconds gives the frame count.`);
  let records=6+i, frequent=2+i%3;
  add("mining","itemset-support",`An itemset occurs in ${frequent} of ${records} basket records. Which fraction expresses its support?`,`${frequent}/${records}`,[`${records}/${frequent}`,`${records-frequent===frequent?frequent-1:records-frequent}/${records}`,`${frequent}/${records+1}`],`Support is the fraction of all transactions that contain the itemset.`);
}
console.log(rows.join("\n"));
