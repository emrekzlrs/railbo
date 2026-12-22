#!/bin/bash
set -x
adb wait-for-device
adb shell settings put global window_animation_scale 0
adb shell settings put global hide_error_dialogs 1
adb shell settings put secure immersive_mode_confirmations confirmed
adb install -r Railbo-test.apk
sleep 25   # let the freshly booted system settle
adb logcat -c
adb shell am start -n com.eck.railbo/.MainActivity
mkdir -p out
shot() { adb exec-out screencap -p > out/$1.png; }
SIZE=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); W=${SIZE%x*}; H=${SIZE#*x}
sleep 25; shot 1_home
adb shell input tap $((W/2)) $((H*94/100)); sleep 10; shot 2_match_help      # PLAY -> level 1 match stage
adb shell input tap $((W/2)) $((H*585/1000)); sleep 3; shot 3_match            # OK
for y in 30 36 41 46 52 57 62 68; do for x in 6 29 52 75; do adb shell input swipe $((W*x/100+W/40)) $((H*y/100)) $((W*(x+12)/100+W/40)) $((H*y/100)) 90; done; done
sleep 2; shot 4_match_played
adb shell pidof com.eck.railbo > out/pid.txt || echo "NOT RUNNING" > out/pid.txt
adb logcat -d > out/logcat.txt
true
