import { LogBox } from 'react-native';

// NativeWind's runtime (react-native-css-interop) reads the deprecated ImageBackground export
// at startup. It is library code, so the warning is hidden here.
LogBox.ignoreLogs(['ImageBackground is deprecated']);
