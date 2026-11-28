import { Text, View } from 'react-native';
import { C } from './ui';
const animals = ['🐻', '🐰', '🐥', '🦊', '🐼', '🐱'];
const tones = [C.peach, C.lavender, '#FFF0BC', C.sky, C.green, '#FCE5EC'];
export function StudentAvatar({
  seed,
  size = 52,
}: {
  seed: string;
  size?: number;
}) {
  const index =
    Array.from(seed).reduce((sum, char) => sum + char.charCodeAt(0), 0) %
    animals.length;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.37,
        backgroundColor: tones[index],
        borderWidth: 2,
        borderColor: 'white',
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ rotate: index % 2 ? '4deg' : '-4deg' }],
      }}
    >
      <Text style={{ fontSize: size * 0.55 }}>{animals[index]}</Text>
    </View>
  );
}
