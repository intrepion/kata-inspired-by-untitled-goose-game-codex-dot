type Point = {x:number;y:number};
type Heading = Point & {dx:number;dy:number};
type Held = 'basket'|'ribbon'|'pear'|'hat';
type Hedge = {x1:number;y1:number;x2:number;y2:number};
type FarmerMode = 'working'|'investigate'|'restore'|'chase'|'return'|'tap'|'untie'|'turnoff';
type Farmer = Heading & {wearingHat:boolean;state:FarmerMode;target:Point|Held|null;routine:number;timer:number;notice:number;exposure:number};
type OrchardItem = Point & {id:Held;home:Point;carried:boolean;tied?:boolean;heldByFarmer?:boolean;nudgeCooldown?:number};
type OrchardState = {
 goose: Heading & {carrying:Held|null;running:boolean};farmer:Farmer;items:Record<Held,OrchardItem>;
 goals:{honk:boolean;basket:boolean;hat:boolean;tap:boolean};tap:Point & {on:boolean};nest:Point;
 message:string;messageTime:number;honkCooldown:number;completed:boolean;hidden?:boolean;inSight?:boolean;
};
type OrchardInput = Point & {run?:boolean};
type OrchardAPI = {
 create(): OrchardState;update(s:OrchardState,dt:number,input?:OrchardInput):void;
 interact(s:OrchardState):'tie'|'tap'|'untie'|'drop'|'pick'|'none';
 honk(s:OrchardState):boolean;hint(s:OrchardState):string;distance(a:Point,b:Point):number;cover:Hedge[];
 visible(a:Point,b:Point):boolean;canSee(f:Heading,p:Point):boolean;visionPolygon(f:Heading):Point[];
 VISION:{range:number;near:number;halfAngle:number;noticeTime:number};TAP_RUN_SPEED:number;
 nextWaypoint(a:Point,b:Point):Point|null;facing(f:Pick<Heading,'dx'|'dy'>):string;
};
declare const Orchard: OrchardAPI;
declare const module: {exports: OrchardAPI}|undefined;
