import React from 'react';
import { Modal, ModalProps, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

/** Tablets show the app as a centred, phone-style column instead of stretching it edge to edge. */
const FRAME_WIDTH = 580;
const MARGIN = 44; // clears the tablet status bar and home indicator
const BACKDROP = '#141414';

/** `framed` is false on phones and in narrow split-screen windows. */
export function useAppDimensions() {
  const { width, height } = useWindowDimensions();
  const framed = width >= 700 && height >= 600;
  return { framed, width: framed ? FRAME_WIDTH : width, height: framed ? height - MARGIN * 2 : height };
}

/** Wraps the whole app. The same tree is used on every size, so rotating never remounts the screens. */
export default function AppFrame({ children }: { children: React.ReactNode }) {
  const { framed, width, height } = useAppDimensions();
  return (
    <View style={[styles.fill, framed && styles.backdrop]}>
      <View style={framed ? [styles.frame, { width, height }] : styles.fill}>
        {/* measures the insets of the column itself, which are zero once it is clear of the screen edges */}
        <SafeAreaProvider>{children}</SafeAreaProvider>
      </View>
    </View>
  );
}

/** React Native's Modal covers the whole screen, so on tablets its content is kept inside the same column. */
export function AppModal({ children, ...props }: ModalProps) {
  const { framed, width, height } = useAppDimensions();
  if (!framed) return <Modal {...props}>{children}</Modal>;
  return (
    <Modal {...props}>
      <View style={[styles.fill, styles.center, !props.transparent && { backgroundColor: BACKDROP }]}>
        <View style={[styles.frame, { width, height }, !props.transparent && styles.page]}>{children}</View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  backdrop: { backgroundColor: BACKDROP, alignItems: 'center', justifyContent: 'center' },
  frame: { borderRadius: 24, overflow: 'hidden' },
  page: { backgroundColor: '#FFFFFF' },
});
