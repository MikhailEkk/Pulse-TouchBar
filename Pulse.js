ObjC.import('AppKit')
$.NSBundle.bundleWithPath('/System/Library/PrivateFrameworks/DFRFoundation.framework').load
ObjC.bindFunction('DFRElementSetControlStripPresenceForIdentifier',['void',['id','bool']])
var tray,bar,controller,status,job,pipe,buttons=[],identifier='local.pulsebar.monitor.tray',active=false,shownAt=0,last=0,script
function toggle(){
 if(bar.isVisible){
   $.NSTouchBar.minimizeSystemModalTouchBar(bar)
   active=false
 }else{
   $.NSTouchBar.presentSystemModalTouchBarSystemTrayItemIdentifier(bar,$(identifier))
   active=true; shownAt=Date.now(); last=0; sample()
 }
}
ObjC.registerSubclass({name:'PulseActions',methods:{
 'switchPanel:':{types:['void',['id']],implementation:function(sender){toggle()}},
 'stopPulse:':{types:['void',['id']],implementation:function(sender){cleanup(); $.NSApplication.sharedApplication.terminate(null)}}
}})
function button(label){
 var b=$.NSButton.buttonWithTitleTargetAction($(label),controller,'switchPanel:')
 b.font=$.NSFont.monospacedDigitSystemFontOfSizeWeight(14,0.23)
 return b
}
function run(){
 script=ObjC.unwrap($.NSBundle.mainBundle.resourcePath)+'/monitor.sh'
 controller=$.PulseActions.alloc.init
 status=$.NSStatusBar.systemStatusBar.statusItemWithLength(-1)
 var icon=$.NSImage.imageWithSystemSymbolNameAccessibilityDescription('waveform.path.ecg','Pulse')
 icon.template=true
 status.button.image=icon
 var menu=$.NSMenu.alloc.initWithTitle('Pulse')
 function entry(title,action){
   var item=menu.addItemWithTitleActionKeyEquivalent(title,action,'')
   item.target=controller
 }
 entry('Показать / скрыть на Touch Bar','switchPanel:')
 menu.addItem($.NSMenuItem.separatorItem)
 entry('Завершить Pulse','stopPulse:')
 status.menu=menu
 tray=$.NSCustomTouchBarItem.alloc.initWithIdentifier(identifier)
 var key=button('')
 tray.view=key
 key.imagePosition=1; refresh()
 bar=$.NSTouchBar.alloc.init
 var items=[],ids=[]
 ;['‹','CPU  —','RAM  —','— °C','↓ —    ↑ — Мбит/с'].forEach(function(title,i){
   var id=identifier+'.item'+i
   var item=$.NSCustomTouchBarItem.alloc.initWithIdentifier(id)
   var b=button(title)
   b.widthAnchor.constraintEqualToConstant([44,105,105,94,248][i]).active=true
   if(i>0)b.bezelColor=$.NSColor.colorWithCalibratedRedGreenBlueAlpha(0.10,0.21,0.27,1)
   buttons.push(b); item.view=b; items.push(item); ids.push(id)
 })
 bar.templateItems=$.NSSet.setWithArray($(items))
 bar.defaultItemIdentifiers=$(ids)
 $.NSTouchBarItem.addSystemTrayItem(tray)
 $.DFRElementSetControlStripPresenceForIdentifier($(identifier),true)
}
function sample(){
 if(job && !job.running){
   var data=pipe.fileHandleForReading.readDataToEndOfFile
   var line=ObjC.unwrap($.NSString.alloc.initWithDataEncoding(data,$.NSUTF8StringEncoding))
   var v=line.trim().split(/ {3}/)
   if(v.length===4)for(var i=0;i<4;i++){
     var n=parseInt(v[i].replace(/^(CPU|RAM) /,''),10)
     buttons[i+1].title=v[i]
     if(i===2)paint(n)
     buttons[i+1].bezelColor=n>=[90,90,95,Infinity][i]?$.NSColor.systemRedColor:n>=[75,80,85,Infinity][i]?$.NSColor.systemOrangeColor:$.NSColor.colorWithCalibratedRedGreenBlueAlpha(0.10,0.21,0.27,1)
   }
   job=null; pipe=null
 }
 if(!bar.isVisible && Date.now()-shownAt>2500)active=false
 if(active && !job && Date.now()-last>=1950){
   job=$.NSTask.alloc.init; pipe=$.NSPipe.pipe
   job.launchPath='/bin/sh'; job.arguments=$([script]); job.standardOutput=pipe
   job.launch; last=Date.now()
 }
}
function idle(){try{if(active||job)sample(); if(!active && Date.now()>=nextTemp)refresh(); }catch(e){console.log(String(e))} return 1 }
function cleanup(){
 if(!tray)return
 if(bar.isVisible)$.NSTouchBar.minimizeSystemModalTouchBar(bar)
 $.DFRElementSetControlStripPresenceForIdentifier($(identifier),false)
 $.NSTouchBarItem.removeSystemTrayItem(tray)
 $.NSStatusBar.systemStatusBar.removeStatusItem(status)
 tray=null
}
function reopen(){if(tray)toggle()}
$.NSBundle.bundleWithPath('/System/Library/Frameworks/IOKit.framework').load
ObjC.bindFunction('mach_task_self',['unsigned int',[]])
ObjC.bindFunction('IOServiceMatching',['void *',['char *']])
ObjC.bindFunction('IOServiceGetMatchingService',['unsigned int',['unsigned int','void *']])
ObjC.bindFunction('IOServiceOpen',['int',['unsigned int','unsigned int','unsigned int','unsigned int *']])
ObjC.bindFunction('IOObjectRelease',['int',['unsigned int']])
ObjC.bindFunction('IOServiceClose',['int',['unsigned int']])
ObjC.bindFunction('IOConnectCallStructMethod',['int',['unsigned int','unsigned int','void *','unsigned long','void *','void *']])
function temperature(){
 var service=$.IOServiceGetMatchingService(0,$.IOServiceMatching('AppleSMC'))
 if(!service)return NaN
 var port=Ref()
 try{
   if($.IOServiceOpen(service,$.mach_task_self(),0,port)!==0)return NaN
 }finally{$.IOObjectRelease(service)}
 try{
   var keys=['CXCT','F0CT','E0CT']
   for(var k=0;k<keys.length;k++){
     // AppleSMC read-only sp78 temperature request, 2-byte payload
     var request=$(keys[k]+'\0'.repeat(24)+'\x02'+'\0'.repeat(13)+'\x05'+'\0'.repeat(37)).dataUsingEncoding($.NSUTF8StringEncoding)
     var out=$.NSMutableData.dataWithLength(80),size=$('P'+'\0'.repeat(7)).dataUsingEncoding(4).mutableCopy
     if($.IOConnectCallStructMethod(port[0],2,request.bytes,80,out.mutableBytes,size.mutableBytes)!==0)continue
     var result=ObjC.unwrap(out.subdataWithRange($.NSMakeRange(40,1)).base64EncodedStringWithOptions(0))
     if(result!=='AA==')continue
     var code=ObjC.unwrap(out.subdataWithRange($.NSMakeRange(48,2)).base64EncodedStringWithOptions(0))
     var alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
     var t=alphabet.indexOf(code[0])*4+alphabet.indexOf(code[1])/16+alphabet.indexOf(code[2])/1024
     if(t>=1 && t<=120)return Math.round(t)
   }
 }finally{$.IOServiceClose(port[0])}
 return NaN
}
var icons=[],level=-1,nextTemp=0
function pulseImage(index){
 if(icons[index])return icons[index]
 var rgb=[[54,245,143],[255,218,49],[255,138,39],[255,63,76],[172,179,187]][index]
 var im=$.NSImage.alloc.initWithSize($.NSMakeSize(34,22))
 im.lockFocus
 try{
  $.NSColor.colorWithSRGBRedGreenBlueAlpha(rgb[0]/255,rgb[1]/255,rgb[2]/255,1).setStroke
  var path=$.NSBezierPath.bezierPath
  path.lineWidth=2.4;path.lineJoinStyle=1;path.lineCapStyle=1
  path.moveToPoint($.NSMakePoint(2,10))
  ;[[8,10],[11,14],[14,6],[17.5,20],[21,2],[24.5,12],[27,10],[32,10]].forEach(function(p){path.lineToPoint($.NSMakePoint(p[0],p[1]))})
  path.stroke
 }finally{im.unlockFocus}
 im.template=false;icons[index]=im;return im
}
function paint(t){
 var idx=!isFinite(t)?4:t>=95?3:t>=85?2:t>=75?1:0
 if(idx!==level){tray.view.image=pulseImage(idx);level=idx}
 nextTemp=Date.now()+4900
}
function refresh(){var t=NaN;try{t=temperature()}catch(e){console.log(String(e))}paint(t)}
