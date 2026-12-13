Update the current JABZEN Android client in place. The approved identity is the asymmetric black radial jabzen digital twin. on white. Work on an isolated copy of the current source. Preserve uncommitted work. Do not replace the project, change the package name, sign with new keys, deploy, migrate, enable billing or begin Phase 8.

Limit changes to theme, system bars, presentation, localized accessibility labels, drawable and launcher resources. Preserve ViewModel, repositories, Room, v1 URLs and DTOs, auth, creator verification, SSE, revisions, idempotency, tombstones, 409 handling, memory and notification consent, Digital DNA, emergency stop, permission prompts, action confirmation and existing tests.

In com.example.ui.theme.Color.kt keep existing token names. Set CosmicVoid/Deep/Surface/SurfaceElevated/Border to FFFFFF/F9F9F9/F4F4F4/ECECEC/D6D6D6. Set SingularityCyan/CyanDim/CyanGlow to 111111/EEEEEE/202020, NeuralGold/GoldSoft to 292929/222222, NebulaIndigo/Violet to 333333/505050, VerifiedEmerald/AlertCrimson to 126344/A42433 for semantic states only, StarlightPrimary/Secondary/Muted to 0A0A0A/404040/636363. Use opaque colors. In Theme.kt use lightColorScheme even in system dark mode, retain shapes and typography, white on dark controls, GoldContainer EEEEEE, IndigoContainer F1F1F1, SubtleBorder DCDCDC. In MainActivity use SystemBarStyle.light(Color.TRANSPARENT, Color.BLACK) for both bars. In values/themes.xml use DeviceDefault.Light.NoActionBar with white window background.

Replace CosmicBackdrop starfield with a white full-size Box containing existing content. Preserve CosmicCard. Keep JabzenCoreOrb signature, accessible button semantics, cd_core_orb, jabzen_core_orb, onTapCore, clip and existing tap targets. Replace its canvas with Compose Image using painterResource and null child description. Use jabzen_twin at 160dp and up, jabzen_small below. Scale idle and low-power to 1, listening to 0.93 + 0.07 times smoothed real RMS clamped to 0..1, other active states to 0.96. Respect reduced motion. No fabricated activity. Keep state indicators. In CoreScreen use lowercase jabzen, white send and active mic icons, dark idle mic. Keep controls and shortcuts accessible.

Generate the exact vectors below once from the Android project root with Node. Review existing customizations first. Keep adaptive and monochrome launcher references and add mipmap-anydpi-v24/ic_launcher.xml and ic_launcher_round.xml as layer-lists of ic_launcher_background followed by ic_launcher_foreground. Preserve existing notification icons. Do not add Node as an app dependency.

```js
const fs=require("fs"), write=fs.writeFileSync
const lengths=[510,508,504,498,489,478,465,451,438,425,417,416,421,434,453,474,494,500,486,459,432,414,404,402,407,419,436,455,472,484,492,496,495,493,492,492,492,492,492,491,492,490,490,488,486,486,487,488,489,488,485,482,481,481,482,480,477,472,464,451,436,418,402,389,381,377,379,389,404,425,449,472,490,503,510]
function rays(n){
return Array.from({length:n},(_,i)=>{
const t=i*2*Math.PI/n
const pt=r=>[798+Math.sin(t)*r,809-Math.cos(t)*r].map(v=>v.toFixed(1)).join(' ')
return 'M'+pt(n===75?237:197)+'L'+pt(lengths[Math.round(i*75/n)])
}).join(' ')}
const j='M660 763h13v12h-13z M660 781h13v48q0 20-19 20v-13q6 0 6-7z'
const word=j+' M721 781V830 M720 806a18.5 18.5 0 1 0-37 0a18.5 18.5 0 1 0 37 0 M740 763V830 M781 806a18.5 18.5 0 1 0-37 0a18.5 18.5 0 1 0 37 0 M790 787.5H824V791L796 820V823.5H832 M873 816A18.5 18.5 0 1 1 875 805H840 M891 781V830 M891 806C891 781 928 781 928 806V830'
const shape=word.slice(j.length)
const tagline='M768 840V862 M768 854.5a6.3 7 0 1 0-12.6 0a6.3 7 0 1 0 12.6 0 M775 848V862M775 842v.7 M793 848V861Q793 871 781 866 M793 854.5a6 7 0 1 0-12 0a6 7 0 1 0 12 0 M800 848V862 M800 842v.7 M809 843V858Q809 862 813 862 M805 848H813 M829 848V862 M829 854.5a6 7 0 1 0-12 0a6 7 0 1 0 12 0 M836 841V862 M852 843V858Q852 862 856 862 M848 848H856 M860 848L865 862L870 848L875 862L880 848 M885 848V862 M885 842v.7 M892 848V862 M892 854Q892 848 898 848Q904 848 904 854V862 M909 861v.7'
const full=[[rays(75),8],[j,0],[shape,13],[tagline,2]]
const mini=[[rays(26),27],['M775 686h55v50h-55z M775 760h55v115q0 88-88 88v-52q33 0 33-36z',0]]
const dir='app/src/main/res/'
fs.mkdirSync(dir+'drawable',{recursive:true})
function xml(name,paths,size){
write(dir+'drawable/'+name+'.xml','<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="'+size+'" android:viewportHeight="'+size+'">\n  <group android:translateX="'+(size/2-798)+'" android:translateY="'+(size/2-809)+'">\n'+paths.map(([d,w])=>'    <path android:pathData="'+d+'" '+(w?'android:strokeColor="#000000" android:strokeWidth="'+w+'"':'android:fillColor="#000000"')+'/>').join('\n')+'\n  </group>\n</vector>\n')}
xml('jabzen_twin',full,1060)
xml('ic_launcher_foreground',mini,1740)
xml('jabzen_small',mini,1060)
write(dir+'drawable/ic_launcher_background.xml','<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle"><solid android:color="#FFFFFF"/></shape>\n')
```

Run ./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug and connectedDebugAndroidTest on a test device if available. Verify launcher masking, large fonts, TalkBack, offline, voice consent, mic stop and account switching. Report changed paths, test counts, real APK path and SHA-256, and untested items. Do not publish or wipe data.
