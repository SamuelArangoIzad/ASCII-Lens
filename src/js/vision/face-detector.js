import {modelRegistry} from './model-registry.js';
const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
modelRegistry.register('blazeface',{"packageVersion":"0.10.21","architecture":"short-range-float16","kind":"face-detection","package":"@mediapipe/tasks-vision","runtime":"mediapipe","capabilities":["face-detection","bounding-boxes"],"vocabulary":"face","classCount":1,"inputMode":"frame","resourceTier":"supplemental","weightTerms":"pending"},async()=>{
      const {FilesetResolver,FaceDetector}=await import(`${base}/vision_bundle.mjs`);
      const files=await FilesetResolver.forVisionTasks(`${base}/wasm`);
      return FaceDetector.createFromOptions(files,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',delegate:'CPU'},runningMode:'IMAGE',minDetectionConfidence:0.55});
});
export function loadFaceDetector(){return modelRegistry.load('blazeface');}
