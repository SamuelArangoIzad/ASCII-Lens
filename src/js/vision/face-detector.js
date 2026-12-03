const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22';
let loading;
export function loadFaceDetector(){
  if(!loading){
    loading=(async()=>{
      const {FilesetResolver,FaceDetector}=await import(`${base}/vision_bundle.mjs`);
      const files=await FilesetResolver.forVisionTasks(`${base}/wasm`);
      return FaceDetector.createFromOptions(files,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',delegate:'CPU'},runningMode:'IMAGE',minDetectionConfidence:0.55});
    })();
    loading.catch(()=>{loading=null;});
  }
  return loading;
}
