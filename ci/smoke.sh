#!/bin/bash
set -x
adb wait-for-device
adb shell settings put global window_animation_scale 0
adb install -r Railbo-test.apk
adb logcat -c
adb shell am start -n com.eck.railbo/.MainActivity
mkdir -p out
sleep 12; adb exec-out screencap -p > out/1_start.png
sleep 10; adb exec-out screencap -p > out/2_home.png
SIZE=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); W=${SIZE%x*}; H=${SIZE#*x}
# close daily modal if any (tap outside), then tap PLAY (bottom centre)
adb shell input tap $((W/2)) $((H*94/100)); sleep 2
adb exec-out screencap -p > out/3_after_play.png
sleep 8; adb exec-out screencap -p > out/4_game.png
adb shell input tap $((W/2)) $((H/2)); sleep 6
adb exec-out screencap -p > out/5_game2.png
adb logcat -d > out/logcat.txt
adb shell pidof com.eck.railbo > out/pid.txt || echo "NOT RUNNING" > out/pid.txt
true
