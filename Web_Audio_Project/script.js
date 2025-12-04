//Fix up prefixing
var audioContext = new( window.AudioContext || window.webkitAudioContext)();

/* Nodes & Variables*/
let gainNode = audioContext.createGain();
let BiquadFilterNode = audioContext.createBiquadFilter();
let analyser = audioContext.createAnalyser();
let distortion = audioContext.createWaveShaper();
let reverb; 
let loop = false;
let audioBuffer;
let sound;
var dry = audioContext.createGain();
var wet = audioContext.createGain();


/*file input*/
var input = document.getElementById('fileInput');

//Original file player for one track
/*input.addEventListener('change',function(event) {
    let file = event.target.files[0];
    let reader = new FileReader();
    
    reader.onload = async function(event){
        audioBuffer = await audioContext.decodeAudioData(event.target.result);
        document.getElementById("playSound").disabled = false;
        document.getElementById("downloadAudio").disabled=false;
    };
    reader.readAsArrayBuffer(file);
}
);*/

//file input for multiple tracks
input.addEventListener('change', async function (event) {
    const files = Array.from(event.target.files);
    if (files.length === 0) {
        return;
    }

    const startIndex = tracks.length;


    if (tracks.length === 0 && trackSelect.options.length === 0) {
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "-- Select a track --";
        trackSelect.appendChild(placeholder);
    }

 
    for (let i = 0; i < files.length; i++) {
        const file = files[i];

        const arrayBuffer = await file.arrayBuffer();
        const decoded = await audioContext.decodeAudioData(arrayBuffer);

        const trackIndex = tracks.length; 
        tracks.push({
            name: file.name,
            buffer: decoded
        });

        const option = document.createElement("option");
        option.value = trackIndex;
        option.textContent = file.name;
        trackSelect.appendChild(option);
    }

    if (currentTrackIndex === -1 && tracks.length > 0) {
        currentTrackIndex = 0;
        audioBuffer = tracks[0].buffer;
        document.getElementById("playSound").disabled = false;
        document.getElementById("downloadAudio").disabled=false;
        trackSelect.value = "0";
    }
});

//Allowing user to change selected track
let tracks = [];
let currentTrackIndex = -1;
const trackSelect = document.getElementById("trackSelect");
trackSelect.addEventListener("change",(event) =>{
    const index = parseInt(event.target.value, 10);
    if (Number.isNaN(index) || !tracks[index]){
        return;
    }

    currentTrackIndex = index;
    audioBuffer = tracks[index].buffer;
    if (sound) {
        stopAudio();
        playSound();
    }
});


/*Playing sound*/
function playAudio(){
    if(!audioBuffer || !reverb) return;

    if (sound){
        sound.disconnect();
    }
    
    //source
    sound = audioContext.createBufferSource();
    sound.buffer = audioBuffer;

    //looping the sound
    sound.loop = loop;
    
    //dry sounds
    sound.connect(dry);
    sound.connect(BiquadFilterNode);
    BiquadFilterNode.connect(dry);

    //wet sounds
    sound.connect(reverb);
    reverb.connect(BiquadFilterNode);
    reverb.connect(wet);
    BiquadFilterNode.connect(wet);

    //visualisation
    sound.connect(analyser);
    analyser.connect(distortion);
    analyser.connect(audioContext.destination);

   //Compressor
   updateConnections();
    
    dry.connect(gainNode);
    wet.connect(gainNode);
    gainNode.connect(audioContext.destination);
    gainNode.connect(analyser);
            
}

/*Visualise audio*/
var canvas = document.getElementById('visual');
var canvasContext = canvas.getContext('2d');


analyser.fftSize = 2048;
var bufferLength = analyser.frequencyBinCount;
var dataArray = new Uint8Array(bufferLength);

//drawing function to visualise audio

function draw() {
  requestAnimationFrame(draw);
  analyser.getByteTimeDomainData(dataArray);
  
  // Begin the path
  canvasContext.fillStyle = 'black';
  canvasContext.fillRect(0,0,canvas.width,canvas.height);
  canvasContext.lineWidth = 2;
  canvasContext.strokeStyle = "green";
  canvasContext.beginPath();
  // Draw each point in the waveform
  const sliceWidth = canvas.width / bufferLength;
  let x = 0;
  for (let i = 0; i < bufferLength; i++) {
    const v = dataArray[i] / 128.0;
    const y = v * (canvas.height / 2);

    if (i === 0) {
      canvasContext.moveTo(x, y);
    } else {
      canvasContext.lineTo(x, y);
    }

    x += sliceWidth;
  }

  // Finish the line
  canvasContext.lineTo(canvas.width, canvas.height / 2);
  canvasContext.stroke();
}

draw();


/*Effects*/
const mixSelect = document.getElementById("impulse");

async function createReverb(fileName){
    let convolver = audioContext.createConvolver();  
    let response = await fetch(fileName);
    let arrayBuffer = await response.arrayBuffer();
    convolver.buffer = await audioContext.decodeAudioData(arrayBuffer);

    return convolver;
}

async function initReverb(){
    reverb=await createReverb(mixSelect.value);
  }

initReverb();

//Reverb dry/wet gain
var mix = function(value){
    dry.gain.value = (1.0-value);
    wet.gain.value = value;
}


/*Changing Frequency*/
var freqSlider=document.getElementById("freqSlider");
var freqDisplay = document.getElementById("freqDisplay");

function changeFrequency(value){
    BiquadFilterNode.frequency.setValueAtTime(value, audioContext.currentTime);
    freqDisplay.innerHTML= value+ "Hz";
}

freqSlider.addEventListener('input', (e) => changeFrequency(e.target.value));

//*Gain*/
var gain = document.getElementById('gainSlider');

gain.addEventListener("input",function(){
    gainNode.gain.value= parseFloat(this.value)/100;
});

//For Wet/Dry gain
mixSelect.addEventListener("change",async () =>{
    reverb=await createReverb(mixSelect.value);
});


/*Filters*/
BiquadFilterNode.type = "lowpass";
BiquadFilterNode.frequency.setValueAtTime(1000, audioContext.currentTime);
BiquadFilterNode.gain.setValueAtTime(25, audioContext.currentTime);
var filterSelect = document.getElementById("Filter");

//Filter
filterSelect.addEventListener("change", () =>{
    BiquadFilterNode.type=filterSelect.value;
});


/*loop button*/
document.getElementById("loopSound").addEventListener("change", function(event){
    loop = event.target.checked;
});

/*Download audio*/
const downloadButton = document.getElementById("downloadAudio");
downloadButton.addEventListener("click", () =>{
    downloadEditedAudio();
});

/** Compressor */
let compressor = audioContext.createDynamicsCompressor();
compressor.threshold.setValueAtTime(-50, audioContext.currentTime);
compressor.knee.setValueAtTime(40, audioContext.currentTime);
compressor.ratio.setValueAtTime(12, audioContext.currentTime);
compressor.attack.setValueAtTime(0, audioContext.currentTime);
compressor.release.setValueAtTime(0.25, audioContext.currentTime);

const addBtn = document.getElementById("addButton");
const removeBtn = document.getElementById("removeButton");

let compressorActive = false;
addBtn.onclick = () => {
    compressorActive = true;
    updateConnections();
};

removeBtn.onclick = () => {    
    compressorActive = false;
    updateConnections();  
};

function updateConnections(){
    dry.disconnect();
    wet.disconnect();
    compressor.disconnect();

    if(compressorActive){
        dry.connect(compressor);
        wet.connect(compressor);
        compressor.connect(gainNode);
    }

    else{
        dry.connect(gainNode);
        wet.connect(gainNode);
    }
}

async function downloadEditedAudio() {
    if (!audioBuffer) {
        console.log("No audio to export");
        return;
    }
    const numChannels = audioBuffer.numberOfChannels;
    const sampleRate = audioBuffer.sampleRate;
    const length = audioBuffer.length;

    const offlineCtx = new OfflineAudioContext(numChannels, length,sampleRate);

    const source = offlineCtx.createBufferSource();
    const offlineBuffer = offlineCtx.createBuffer(numChannels, length, sampleRate);
    for (let ch = 0; ch <numChannels; ch++){
        offlineBuffer.getChannelData(ch).set(audioBuffer.getChannelData(ch));
    }
    source.buffer =offlineBuffer;

    const offDry = offlineCtx.createGain();
    offDry.gain.value = dry.gain.value;

    const offWet = offlineCtx.createGain();
    offWet.gain.value = wet.gain.value;

    const offFilter = offlineCtx.createBiquadFilter();
    offFilter.type = BiquadFilterNode.type;
    offFilter.frequency.value = BiquadFilterNode.frequency.value;
    offFilter.gain.value = BiquadFilterNode.gain.value;

    const offReverb = offlineCtx.createConvolver();
    if(reverb && reverb.buffer){
        offReverb.buffer = reverb.buffer;
    }

    const offMaster = offlineCtx.createGain();
    offMaster.gain.value = gainNode.gain.value;



    source.connect(offDry);
    source.connect(offFilter);

    offFilter.connect(offDry);
    offFilter.connect(offWet);

    source.connect(offReverb);
    offReverb.connect(offWet);

    offDry.connect(offMaster);
    offWet.connect(offMaster);

    offMaster.connect(offlineCtx.destination);
    

    source.start();

    const rendered = await offlineCtx.startRendering();
    const wavBlob = audioBufferToWavBlob(rendered);
    triggerDownload(wavBlob, "edited-audio.wav");
}

function audioBufferToWavBlob(buffer) {
    const numChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const numFrames = buffer.length;
    const bytesPerSample = 2;
    const blockAlign = numChannels *bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = numFrames * blockAlign;
    const bufferSize = 44 + dataSize;

    const arrayBuffer = new ArrayBuffer(bufferSize);
    const view =new DataView(arrayBuffer);

    let offset =0;

    function writeString(str) {
        for (let i = 0; i < str.length; i++) {
            view.setUint8(offset++, str.charCodeAt(i));
        }
    }
    writeString("RIFF");
    view.setUint32(offset, 36 + dataSize, true); offset += 4;
    writeString("WAVE");
    writeString("fmt ");
    view.setUint32(offset, 16, true); offset += 4;     
    view.setUint16(offset, 1, true); offset += 2;      
    view.setUint16(offset, numChannels, true); offset += 2;
    view.setUint32(offset, sampleRate, true); offset += 4;
    view.setUint32(offset, byteRate, true); offset += 4;
    view.setUint16(offset, blockAlign, true); offset += 2;
    view.setUint16(offset, 16, true); offset += 2;     
    writeString("data");
    view.setUint32(offset, dataSize, true); offset += 4;

   
    const channelData = [];
    for (let ch = 0; ch < numChannels; ch++) {
        channelData.push(buffer.getChannelData(ch));
    }

    for (let i = 0; i <numFrames; i++) {
        for (let ch = 0; ch <numChannels; ch++) {
            let sample = channelData[ch][i];
            sample = Math.max(-1, Math.min(1, sample));
            const intSample = sample <0 ? sample * 0x8000 :sample* 0x7FFF;
            view.setInt16(offset, intSample, true);
            offset += 2;
        }
    }
    return new Blob([arrayBuffer], { type: "audio/wav" });
}

function triggerDownload(blob,filename){
    const url = URL.createObjectURL(blob);
    const a =document.createElement("a");
    a.href =url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}




//assign play & stop function
var startButton = document.getElementById("playSound");
var stopButton = document.getElementById("stopSound");
var slider = document.getElementById("Slider");


slider.addEventListener('input',function(){
    changeValue(this.value, 'mix')
});

document.getElementById("playSound").addEventListener("click", async ()=>{
    await audioContext.resume();
    playSound();
});

document.getElementById("stopSound").addEventListener("click",()=>{
    audioContext.suspend();
    stopAudio();
});




function playSound(){
    playAudio();
    UI('play');
    sound.start();
    sound.onended = function (){
        UI('stop')
    }
}
function stopAudio() {
    UI('stop')
    sound.stop(0)
}

function UI(state){
    switch(state){
        case 'play':
            startButton.disabled = true;
            stopButton.disabled = false;
            //panningSlider.disabled = false;
            //downloadButton.disabled = false;
            break;
        
        case 'stop':
            startButton.disabled = false;
            stopButton.disabled = true;
            //panningSlider.disabled = true;
            break;

}}

mix(1.0)
function changeValue(string,type){
    var value = parseFloat(string)/100;

    switch(type){
        case 'mix':
        mix(value);
            break;
    }
}

/*This was completely AI generated and is just for stypling purposes*/
function updateMood() {
    analyser.getByteFrequencyData(dataArray);

    // Split frequency bands roughly: bass, mids, treble
    const bass = dataArray.slice(0, dataArray.length / 3).reduce((a,b)=>a+b,0) / (dataArray.length/3);
    const mid = dataArray.slice(dataArray.length/3, 2*dataArray.length/3).reduce((a,b)=>a+b,0) / (dataArray.length/3);
    const treble = dataArray.slice(2*dataArray.length/3).reduce((a,b)=>a+b,0) / (dataArray.length/3);

    // Determine mood based on which frequency is strongest
    let moodClass = '';
    if (bass > mid && bass > treble) {
        moodClass = 'mood-energy'; // strong bass -> energetic
    } else if (treble > bass && treble > mid) {
        moodClass = 'mood-chill';  // strong treble -> chill
    } else {
        moodClass = 'mood-calm';   // mids dominate -> calm
    }

    // Update body class
    document.body.className = moodClass;

    // Loop continuously
    requestAnimationFrame(updateMood);
}

// Start updating mood when audio plays
updateMood();

