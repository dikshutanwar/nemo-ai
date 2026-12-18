import { useEffect, useId } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import * as Haptics from 'expo-haptics';

/**
 * Nemo, drawn in vector so every part can move on its own.
 * The art lives in a 200x200 design box; `size` scales the whole character.
 * Layers (back to front): shadow, feet+body, face, arms, mood extras.
 */
export type NemoMood =
  | 'happy'     // default idle smile
  | 'wave'      // greeting
  | 'thinking'  // processing / pondering
  | 'talking'   // replying in chat
  | 'celebrate' // goal reached, success
  | 'worried'   // overspending, errors
  | 'curious'   // asking a question / empty states
  | 'shy'       // covers eyes (password fields)
  | 'sleepy';   // quiet / nothing to do

type Props = {
  mood?: NemoMood;
  size?: number;
  onPress?: () => void;
  style?: ViewStyle;
};

const BODY_DARK = '#1FB59B';
const EYE = '#2A1D19';

export function Nemo({ mood = 'happy', size = 160, onPress, style }: Props) {
  const k = size / 200;
  // Gradient ids must be unique per instance: on web, a hidden screen's Nemo would otherwise own the id.
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const bodyId = `nemoBody${uid}`;
  const armId = `nemoArm${uid}`;

  const bob = useSharedValue(0);       // vertical float
  const breathe = useSharedValue(0);   // squash & stretch 0..1
  const blink = useSharedValue(1);     // eye scaleY
  const armL = useSharedValue(35);     // rotation in degrees
  const armR = useSharedValue(-35);
  const mouth = useSharedValue(1);     // mouth scaleY (talking)
  const sway = useSharedValue(0);      // body tilt
  const pop = useSharedValue(1);       // tap squish
  const extra = useSharedValue(0);     // 0..1 loop driving sparkles/dots

  // Idle loops that run in every mood.
  useEffect(() => {
    breathe.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.sin) }), -1, true);
    blink.value = withRepeat(
      withSequence(
        withDelay(2600, withTiming(0.1, { duration: 70 })),
        withTiming(1, { duration: 110 }),
        withDelay(160, withTiming(0.1, { duration: 70 })),
        withTiming(1, { duration: 110 }),
        withDelay(3400, withTiming(1, { duration: 1 })),
      ),
      -1,
    );
    extra.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.linear }), -1);
  }, []);

  // Mood-specific motion.
  useEffect(() => {
    [bob, armL, armR, mouth, sway].forEach((v) => cancelAnimation(v));
    const ease = Easing.inOut(Easing.quad);
    const float = (amp: number, ms: number) =>
      withRepeat(withSequence(withTiming(-amp, { duration: ms, easing: ease }), withTiming(0, { duration: ms, easing: ease })), -1);

    armL.value = withSpring(35);
    armR.value = withSpring(-35);
    mouth.value = withTiming(1);
    sway.value = withTiming(0);
    bob.value = float(5, 1300);

    switch (mood) {
      case 'wave':
        armR.value = withSequence(
          withSpring(-150, { damping: 12 }),
          withRepeat(withSequence(withTiming(-125, { duration: 260 }), withTiming(-160, { duration: 260 })), -1, true),
        );
        break;
      case 'celebrate':
        bob.value = withRepeat(
          withSequence(withTiming(-22, { duration: 260, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 240, easing: Easing.in(Easing.quad) })),
          -1,
        );
        armL.value = withRepeat(withSequence(withTiming(150, { duration: 250 }), withTiming(120, { duration: 250 })), -1, true);
        armR.value = withRepeat(withSequence(withTiming(-150, { duration: 250 }), withTiming(-120, { duration: 250 })), -1, true);
        break;
      case 'talking':
        mouth.value = withRepeat(withSequence(withTiming(0.35, { duration: 140 }), withTiming(1.1, { duration: 160 })), -1, true);
        armR.value = withRepeat(withSequence(withTiming(-55, { duration: 500 }), withTiming(-30, { duration: 500 })), -1, true);
        break;
      case 'thinking':
        sway.value = withSpring(-6);
        armR.value = withSpring(-125, { damping: 14 }); // hand to chin-ish
        bob.value = float(3, 1800);
        break;
      case 'worried':
        sway.value = withRepeat(withSequence(withTiming(-3, { duration: 120 }), withTiming(3, { duration: 120 })), 4, true);
        armL.value = withSpring(15);
        armR.value = withSpring(-15);
        break;
      case 'curious':
        sway.value = withSpring(8);
        break;
      case 'shy':
        armL.value = withSpring(-118, { damping: 14 });
        armR.value = withSpring(118, { damping: 14 });
        bob.value = withTiming(0);
        break;
      case 'sleepy':
        bob.value = float(2, 2400);
        armL.value = withSpring(20);
        armR.value = withSpring(-20);
        break;
    }
  }, [mood]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: bob.value * k },
      { rotate: `${sway.value}deg` },
      { scaleX: (1 - breathe.value * 0.018) * pop.value },
      { scaleY: (1 + breathe.value * 0.03) * (2 - pop.value) },
    ],
  }));
  const shadowStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: 1 + bob.value / 60 }],
    opacity: 0.18 + bob.value / 200,
  }));
  const eyeStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));
  const mouthStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: mouth.value }] }));
  const armLStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${armL.value}deg` }] }));
  const armRStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${armR.value}deg` }] }));
  const sparkleStyle = useAnimatedStyle(() => ({
    opacity: 0.4 + 0.6 * Math.sin(extra.value * Math.PI),
    transform: [{ scale: 0.8 + 0.3 * Math.sin(extra.value * Math.PI) }],
  }));
  const floatUpStyle = useAnimatedStyle(() => ({
    opacity: 1 - extra.value,
    transform: [{ translateY: -extra.value * 24 * k }],
  }));

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    pop.set(withSequence(withTiming(1.12, { duration: 90 }), withSpring(1, { damping: 5, stiffness: 220 })));
    onPress?.();
  };

  const eyesClosed = mood === 'celebrate' || mood === 'shy' || mood === 'sleepy';
  const lookUp = mood === 'thinking';

  // Absolute placement helper in design units.
  const box = (x: number, y: number, w: number, h: number): ViewStyle => ({
    position: 'absolute', left: x * k, top: y * k, width: w * k, height: h * k,
  });

  const arm = (side: 'l' | 'r') => (
    <Animated.View
      style={[box(side === 'l' ? 21 : 153, 112, 26, 46), { transformOrigin: '50% 12%' }, side === 'l' ? armLStyle : armRStyle]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 26 46">
        <Path d="M3 10 C3 2 23 2 23 10 L23 33 C23 46 3 46 3 33 Z" fill={`url(#${armId}${side})`} />
        <Defs>
          <RadialGradient id={`${armId}${side}`} cx="35%" cy="30%" r="80%">
            <Stop offset="0" stopColor="#7DEBD6" />
            <Stop offset="1" stopColor={BODY_DARK} />
          </RadialGradient>
        </Defs>
      </Svg>
    </Animated.View>
  );

  return (
    <Pressable onPress={handlePress} disabled={!onPress} style={[{ width: size, height: size }, style]} accessibilityLabel={`Nemo, ${mood}`}>
      {/* ground shadow */}
      <Animated.View style={[box(45, 182, 110, 14), { borderRadius: 999, backgroundColor: '#3B2A1A' }, shadowStyle]} />

      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: '50% 95%' }, bodyStyle]}>
        {/* feet + body */}
        <Svg width={size} height={size} viewBox="0 0 200 200" style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id={bodyId} cx="38%" cy="30%" r="75%">
              <Stop offset="0" stopColor="#A6F5E6" />
              <Stop offset="0.45" stopColor="#4EDEC4" />
              <Stop offset="1" stopColor={BODY_DARK} />
            </RadialGradient>
          </Defs>
          <Ellipse cx="74" cy="180" rx="15" ry="10" fill={BODY_DARK} />
          <Ellipse cx="126" cy="180" rx="15" ry="10" fill={BODY_DARK} />
          <Path
            d="M100 30 C150 30 182 62 182 112 C182 158 148 182 100 182 C52 182 18 158 18 112 C18 62 50 30 100 30 Z"
            fill={`url(#${bodyId})`}
          />
          {/* glossy highlight */}
          <Ellipse cx="68" cy="60" rx="24" ry="11" fill="#FFFFFF" opacity={0.55} transform="rotate(-24 68 60)" />
          <Ellipse cx="96" cy="47" rx="5" ry="3.5" fill="#FFFFFF" opacity={0.5} />
          {/* cheeks */}
          <Ellipse cx="52" cy="124" rx="15" ry="9" fill="#FF8FA0" opacity={mood === 'worried' ? 0.35 : 0.75} />
          <Ellipse cx="148" cy="124" rx="15" ry="9" fill="#FF8FA0" opacity={mood === 'worried' ? 0.35 : 0.75} />
          {/* brows */}
          {mood === 'worried' ? (
            <G stroke={EYE} strokeWidth={3.5} strokeLinecap="round" fill="none">
              <Path d="M60 82 Q70 76 80 80" />
              <Path d="M120 80 Q130 76 140 82" />
            </G>
          ) : (
            <G stroke={EYE} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.75}>
              <Path d={mood === 'curious' ? 'M60 74 Q70 66 80 72' : 'M62 80 Q71 74 80 78'} />
              <Path d="M120 78 Q129 74 138 80" />
            </G>
          )}
        </Svg>

        {/* eyes */}
        {eyesClosed ? (
          <Svg width={size} height={size} viewBox="0 0 200 200" style={StyleSheet.absoluteFill}>
            <G stroke={EYE} strokeWidth={4.5} strokeLinecap="round" fill="none">
              {mood === 'sleepy' ? (
                <>
                  <Path d="M62 104 Q72 110 82 104" />
                  <Path d="M118 104 Q128 110 138 104" />
                </>
              ) : (
                <>
                  <Path d="M61 106 Q72 92 83 106" />
                  <Path d="M117 106 Q128 92 139 106" />
                </>
              )}
            </G>
          </Svg>
        ) : (
          <Animated.View style={[box(0, 80, 200, 44), { transformOrigin: '50% 50%' }, eyeStyle]}>
            <Svg width="100%" height="100%" viewBox="0 80 200 44">
              {[72, 128].map((cx) => (
                <G key={cx}>
                  <Circle cx={cx} cy={102} r={14} fill={EYE} />
                  <Circle cx={cx + (lookUp ? 5 : 3)} cy={lookUp ? 94 : 96} r={5} fill="#FFFFFF" />
                  <Circle cx={cx - 5} cy={108} r={2.2} fill="#FFFFFF" opacity={0.8} />
                </G>
              ))}
            </Svg>
          </Animated.View>
        )}

        {/* mouth */}
        <Animated.View style={[box(80, 114, 40, 30), { transformOrigin: '50% 30%' }, mouthStyle]}>
          <Svg width="100%" height="100%" viewBox="80 114 40 30">
            <Mouth mood={mood} />
          </Svg>
        </Animated.View>

        {arm('l')}
        {arm('r')}
      </Animated.View>

      {/* mood extras */}
      {(mood === 'celebrate' || mood === 'wave' || mood === 'happy') && (
        <Animated.View style={[StyleSheet.absoluteFill, sparkleStyle]} pointerEvents="none">
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <G fill="#F5C23E">
              <Path d="M176 34 l5 -14 l5 14 l14 5 l-14 5 l-5 14 l-5 -14 l-14 -5 Z" transform="scale(0.7) translate(78 10)" />
              {mood === 'celebrate' && (
                <>
                  <Path d="M20 50 l4 -10 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 Z" />
                  <Circle cx="30" cy="150" r="4" fill="#F59C9C" />
                  <Circle cx="178" cy="140" r="5" fill="#2FCDB2" />
                  <Circle cx="160" cy="20" r="3.5" fill="#F59C9C" />
                </>
              )}
            </G>
          </Svg>
        </Animated.View>
      )}
      {mood === 'thinking' && (
        <Animated.View style={[box(148, 0, 52, 50)]} pointerEvents="none">
          <ThinkingDots k={k} progress={extra} />
        </Animated.View>
      )}
      {mood === 'curious' && (
        <Animated.View style={[box(160, 6, 34, 40), sparkleStyle]} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 34 40">
            <SvgText x="6" y="34" fontSize="36" fontWeight="bold" fill="#F5C23E">?</SvgText>
          </Svg>
        </Animated.View>
      )}
      {mood === 'worried' && (
        <Animated.View style={[box(158, 52, 18, 26), sparkleStyle]} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 18 26">
            <Path d="M9 0 C12 8 18 13 18 18 A9 8 0 0 1 0 18 C0 13 6 8 9 0 Z" fill="#8FD3F5" />
          </Svg>
        </Animated.View>
      )}
      {mood === 'sleepy' && (
        <Animated.View style={[box(150, 10, 40, 40), floatUpStyle]} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 40 40">
            <SvgText x="4" y="34" fontSize="22" fontWeight="bold" fill="#8A9593">z</SvgText>
            <SvgText x="20" y="18" fontSize="15" fontWeight="bold" fill="#8A9593">z</SvgText>
          </Svg>
        </Animated.View>
      )}
    </Pressable>
  );
}

function Mouth({ mood }: { mood: NemoMood }) {
  const stroke = { stroke: EYE, strokeWidth: 4, strokeLinecap: 'round' as const, fill: 'none' };
  switch (mood) {
    case 'celebrate':
    case 'talking':
      return (
        <G>
          <Path d="M88 120 Q100 140 112 120 Z" fill={EYE} />
          <Ellipse cx="100" cy="131" rx="6" ry="3.5" fill="#F27E87" />
        </G>
      );
    case 'worried':
      return <Path d="M90 132 Q100 123 110 132" {...stroke} />;
    case 'thinking':
      return <Path d="M93 128 Q101 125 109 127" {...stroke} />;
    case 'curious':
      return <Ellipse cx="100" cy="128" rx="5" ry="6" fill={EYE} />;
    case 'sleepy':
      return <Path d="M95 128 L105 128" {...stroke} />;
    default:
      return <Path d="M89 122 Q100 135 111 122" {...stroke} />;
  }
}

function ThinkingDots({ k, progress }: { k: number; progress: SharedValue<number> }) {
  return (
    <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 * k }}>
      {[0, 1, 2].map((i) => <Dot key={i} i={i} k={k} progress={progress} />)}
    </View>
  );
}

function Dot({ i, k, progress }: { i: number; k: number; progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const p = (progress.value * 3 - i + 3) % 3;
    return { opacity: p < 1 ? 1 : 0.3, transform: [{ translateY: p < 1 ? -3 * k : 0 }] };
  });
  return <Animated.View style={[{ width: 9 * k, height: 9 * k, borderRadius: 9, backgroundColor: "#8A9593" }, style]} />;
}
