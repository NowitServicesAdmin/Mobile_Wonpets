import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, Text, View } from "react-native";
import { WebView, WebViewNavigation } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePets } from "../../context/PetsContext";
import { useAuth } from "../../context/AuthContext";
import { io } from "socket.io-client";
import { API_ORIGIN, JITSI_DOMAIN, jitsiRoomFor } from "../../config/env";
import { askForPermission } from "../../utils/permissions";
import { callPanelApi } from "../../services/callPanel.service";
import { doctorService } from "../../services/doctor.service";
import { errorMessage, tokenStore } from "../../services/api";
import { toast } from "../../components/WonPetsAlert";
import PatientPanel from "../../components/doctor/call/PatientPanel";
import AiNoteSheet from "../../components/doctor/call/AiNoteSheet";
import type { Appointment } from "../../data/mock";

type Phase = "permissions" | "connecting" | "ready" | "error";

// same split as the web: the doctor's toolbar has hangup, the patient leaves with the header button
const TOOLBAR_DOCTOR = ["microphone", "camera", "toggle-camera", "chat", "tileview", "hangup"];
const TOOLBAR_PATIENT = ["microphone", "camera", "toggle-camera", "chat", "tileview"];

function roomUrl(room: string, displayName: string, isDoctor: boolean) {
  const opts: Record<string, unknown> = {
    "config.prejoinConfig.enabled": false,
    "config.prejoinPageEnabled": false,
    "config.disableDeepLinking": true,
    "config.enableClosePage": false,
    "config.disableFeedback": true,
    "config.startWithAudioMuted": false,
    "config.startWithVideoMuted": false,
    "config.toolbarButtons": isDoctor ? TOOLBAR_DOCTOR : TOOLBAR_PATIENT,
    "interfaceConfig.MOBILE_APP_PROMO": false,
    "interfaceConfig.SHOW_JITSI_WATERMARK": false,
    "userInfo.displayName": displayName,
  };
  const hash = Object.entries(opts).map(([k, v]) => `${k}=${encodeURIComponent(JSON.stringify(v))}`).join("&");
  return `https://${JITSI_DOMAIN}/${encodeURIComponent(room)}#${hash}`;
}

const ANDROID_UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

function normalizeAppointment(raw: any) {
  if (!raw) return null;
  const pet = raw.petId && typeof raw.petId === "object" ? raw.petId : null;
  const owner = raw.ownerId && typeof raw.ownerId === "object" ? raw.ownerId : null;
  return {
    ...raw,
    id: raw._id ?? raw.id,
    petId: pet?._id ?? (typeof raw.petId === "string" ? raw.petId : undefined),
    pet: pet?.name ?? raw.pet ?? "Patient",
    breed: pet?.breed ?? raw.breed ?? "",
    age: raw.ageLabel ?? raw.age ?? "",
    owner: owner?.name ?? raw.owner ?? "",
    time: raw.time,
  };
}

/** Video consultation for both sides. Doctor: patient panel + AI note. Patient: video only. Same Jitsi room (wonpet-<appointment id>). */
export default function VideoCallScreen({ route, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { appointments } = usePets();
  const { user } = useAuth();
  const appointmentId: string = route.params.id;
  const isDoctor = (route.params?.role ?? ((user as any)?.role === "doctor" ? "doctor" : "owner")) === "doctor";
  const room = jitsiRoomFor(appointmentId);

  const [docAppt, setDocAppt] = useState<any>(null);
  const [showPanel, setShowPanel] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [kb, setKb] = useState(false); // keyboard visible

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKb(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKb(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  useEffect(() => {
    if (!isDoctor) return;
    let off = false;
    callPanelApi.appointment(appointmentId)
      .then((d: any) => { if (!off && d?.success && d.appointment) setDocAppt(normalizeAppointment(d.appointment)); })
      .catch(() => { /* header falls back to defaults */ });
    return () => { off = true; };
  }, [isDoctor, appointmentId]);
  const a: Appointment | any = isDoctor ? docAppt : appointments.find((x) => x.id === appointmentId);

  const webRef = useRef<{ injectJavaScript: (js: string) => void } | null>(null);
  const leftRef = useRef(false);
  const inRoomRef = useRef(false);
  const [phase, setPhase] = useState<Phase>("permissions");
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refusedRef = useRef(false); // the server would not let this doctor start the consultation

  // Camera + mic are asked ONCE here, natively. The WebView never asks again.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const r = await askForPermission("call");
      if (cancelled) return;
      if (r.granted) {
        // A doctor joining starts the consultation. The server refuses while another one is in progress.
        if (isDoctor) {
          try {
            await doctorService.start(appointmentId);
          } catch (e) {
            if (cancelled) return;
            refusedRef.current = true;
            setError(errorMessage(e));
            setPhase("error");
            return;
          }
        }
        if (!cancelled) setPhase("connecting");
      } else {
        setBlocked(r.blocked);
        setError(r.blocked
          ? "Camera and microphone access is needed for the video consultation. Please allow it in Settings and try again."
          : "Camera and microphone access is needed for the video consultation. Tap Try again and choose Allow.");
        setPhase("error");
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const displayName = isDoctor ? `Dr. ${user?.name || "Doctor"}`.replace("Dr. Dr.", "Dr.") : user?.name || "Pet owner";
  const uri = useMemo(() => roomUrl(room, displayName, isDoctor), [room, displayName, isDoctor]);

  // Tell the pet owner once that the doctor has left.
  const reportedRef = useRef(false);
  const reportDoctorLeft = () => {
    if (!isDoctor || reportedRef.current || !inRoomRef.current) return;
    reportedRef.current = true;
    doctorService.endCall(appointmentId).catch(() => toast.error("Couldn't tell the pet owner that the call ended."));
  };
  // covers the hardware back button / swipe back
  useEffect(() => () => reportDoctorLeft(), []);

  // The pet owner's side closes when the doctor ends the call.
  const leaveRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (isDoctor) return;
    const socket = io(API_ORIGIN, { auth: { token: tokenStore.get() }, transports: ["websocket"] });
    socket.on("call:ended", (d: { appointmentId?: string }) => {
      if (d?.appointmentId !== appointmentId) return;
      toast.success("The doctor ended the call.");
      leaveRef.current();
    });
    return () => { socket.disconnect(); };
  }, [isDoctor, appointmentId]);

  // The call is over (End call button OR Jitsi's own hangup). Runs once.
  const leave = () => {
    if (leftRef.current) return;
    leftRef.current = true;
    reportDoctorLeft();
    Keyboard.dismiss();
    setShowPanel(false);
    if (isDoctor) {
      callPanelApi.complete(appointmentId)
        .then(() => toast.success("Appointment marked as completed"))
        .catch((e) => toast.error(errorMessage(e)));
      setShowNote(true);
    } else {
      navigation.goBack();
    }
  };
  leaveRef.current = leave;
  const closeNote = () => { setShowNote(false); navigation.goBack(); };

  const endCall = () => {
    // Never joined, so there is nothing to hang up or mark as completed.
    if (refusedRef.current) return navigation.goBack();
    webRef.current?.injectJavaScript("try{APP.conference.hangup()}catch(e){} true;");
    setTimeout(leave, 600);
  };

  const onNav = (n: WebViewNavigation) => {
    if (n.url.includes(room)) inRoomRef.current = true;
    else if (inRoomRef.current && !n.loading && n.url.includes(JITSI_DOMAIN)) leave();
  };

  const title = isDoctor ? (a?.pet ?? "Video consultation") : (a?.doctor ?? "Video consultation");
  const sub = phase === "error"
    ? "Unable to connect"
    : isDoctor
      ? `${a?.owner ?? "Pet owner"}${a?.time ? ` · ${a.time}` : ""}`
      : `${a?.pet ?? "Your pet"}${a?.time ? ` · ${a.time}` : ""}`;

  const videoStyle = showPanel ? (kb ? { height: 80 } : { flex: 4 }) : { flex: 1 };

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-[#14110F]" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between px-4 py-2.5">
        <View className="flex-1 pr-3">
          <Text className="text-white font-bold" numberOfLines={1}>{title}</Text>
          <Text className="text-white/60 text-xs" numberOfLines={1}>{sub}</Text>
        </View>
        {isDoctor && (
          <Pressable
            onPress={() => setShowPanel((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel="Toggle patient panel"
            className={`h-9 px-3 mr-2 rounded-full flex-row items-center gap-1 active:opacity-80 ${showPanel ? "bg-white" : "bg-primary"}`}
          >
            <Ionicons name="paw" size={14} color={showPanel ? "#F97316" : "#fff"} />
            <Text className={`font-bold text-xs ${showPanel ? "text-primary" : "text-white"}`}>Patient</Text>
          </Pressable>
        )}
        <Pressable onPress={endCall} className="h-9 px-4 rounded-full items-center justify-center bg-red active:opacity-80">
          <Text className="text-white font-bold text-xs">{isDoctor ? "End call" : "Leave call"}</Text>
        </Pressable>
      </View>

      <View style={[videoStyle, { overflow: "hidden" }]}>
        {phase !== "permissions" && phase !== "error" && (
          <WebView
            {...({ ref: webRef } as object)}
            style={{ flex: 1, backgroundColor: "#000" }}
            originWhitelist={["*"]}
            source={{ uri }}
            userAgent={Platform.OS === "android" ? ANDROID_UA : undefined}
            javaScriptEnabled
            domStorageEnabled
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            mediaCapturePermissionGrantType="grant"
            androidLayerType="hardware"
            allowsFullscreenVideo
            setSupportMultipleWindows={false}
            onNavigationStateChange={onNav}
            onLoadEnd={() => setPhase((p) => (p === "connecting" ? "ready" : p))}
            onError={() => { setError("Could not reach the video service. Check your connection and try again."); setPhase("error"); }}
            onHttpError={() => { setError("The video service is unavailable right now. Please try again shortly."); setPhase("error"); }}
          />
        )}

        {(phase === "permissions" || phase === "connecting") && (
          <View pointerEvents="none" className="absolute inset-0 items-center justify-center bg-[#14110F]">
            <ActivityIndicator color="#fff" />
            <Text className="text-white/70 text-sm mt-3">{phase === "permissions" ? "Checking camera & microphone access…" : "Connecting…"}</Text>
          </View>
        )}

        {phase === "error" && (
          <View className="flex-1 items-center justify-center px-8">
            <Text className="text-white text-lg font-bold text-center">Couldn't start the call</Text>
            <Text className="text-white/70 text-sm text-center mt-2">{error}</Text>
            <Pressable
              onPress={() => refusedRef.current ? navigation.goBack() : blocked ? Linking.openSettings() : navigation.replace("VideoCall", { id: appointmentId, role: isDoctor ? "doctor" : "owner" })}
              className="mt-5 h-11 px-6 rounded-full bg-primary items-center justify-center"
            >
              <Text className="text-white font-bold">{refusedRef.current ? "Go back" : blocked ? "Open Settings" : "Try again"}</Text>
            </Pressable>
          </View>
        )}
      </View>

      {isDoctor && showPanel && (
        <View style={{ flex: kb ? 1 : 6 }}>
          <PatientPanel appointment={a} appointmentId={appointmentId} onClose={() => { Keyboard.dismiss(); setShowPanel(false); }} />
        </View>
      )}

      <View style={{ height: kb ? 0 : insets.bottom }} />

      {isDoctor && (
        <AiNoteSheet visible={showNote} appointmentId={appointmentId} petName={a?.pet} onClose={closeNote} />
      )}
    </KeyboardAvoidingView>
  );
}