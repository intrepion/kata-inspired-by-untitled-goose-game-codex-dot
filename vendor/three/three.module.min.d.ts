// Compile-time subset of the checked-in browser renderer used by this scene.
type Vec3 = {x:number;y:number;z:number;set(x:number,y:number,z:number):void};
export class Object3D {
  position:Vec3;rotation:Vec3;scale:Vec3;visible:boolean;frustumCulled:boolean;
  add(object:Object3D):void;
}
export class WebGLRenderer {
  constructor(opts:{canvas:HTMLCanvasElement;antialias:boolean});
  setSize(width:number,height:number,updateStyle:boolean):void;
  setPixelRatio(ratio:number):void;render(scene:Scene,camera:OrthographicCamera):void;
}
export class Color {constructor(hex:string)}
export class Scene extends Object3D {background:Color|null}
export class HemisphereLight extends Object3D {constructor(sky:string,ground:string,intensity:number)}
export class OrthographicCamera extends Object3D {
  constructor(left:number,right:number,top:number,bottom:number,near:number,far:number);
  lookAt(x:number,y:number,z:number):void;updateProjectionMatrix():void;
}
export class MeshLambertMaterial {constructor(options:{color:string})}
export class MeshBasicMaterial {constructor(options:{color:string;transparent:boolean;opacity:number;depthWrite:boolean;side:number})}
export class Mesh extends Object3D {constructor(geometry:BufferGeometry,material:MeshLambertMaterial|MeshBasicMaterial)}
export class BufferGeometry {
  attributes:Record<string,BufferAttribute>;
  setAttribute(name:string,attr:BufferAttribute):void;setDrawRange(start:number,count:number):void;
}
export class BufferAttribute {
  constructor(array:Float32Array,components:number);
  setXYZ(i:number,x:number,y:number,z:number):void;needsUpdate:boolean;
}
export class BoxGeometry extends BufferGeometry {constructor(w:number,h:number,d:number)}
export class SphereGeometry extends BufferGeometry {constructor(radius:number,widthSegments:number,heightSegments:number)}
export class ConeGeometry extends BufferGeometry {constructor(radius:number,height:number,radialSegments:number)}
export class Group extends Object3D {}
export const DoubleSide:number;
