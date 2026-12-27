import { InstrumentSans_400Regular } from '@expo-google-fonts/instrument-sans/400Regular';
import { InstrumentSans_500Medium } from '@expo-google-fonts/instrument-sans/500Medium';
import { InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans/600SemiBold';
import { createNavigationContainerRef, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { APP_NAME } from './config';
import { Routes } from './nav';
import Amount from './screens/Amount';
import Auth from './screens/Auth';
import Info from './screens/Info';
import Admin from './screens/Admin';
import Person from './screens/Person';
import Claim from './screens/Claim';
import Ask from './screens/Ask';
import Details from './screens/Details';
import Orders from './screens/Orders';
import Security from './screens/Security';
import Support from './screens/Support';
import { AskPin } from './screens/AskPin';
import Verify from './screens/Verify';
import Pin from './screens/Pin';
import Plans from './screens/Plans';
import Alerts from './screens/Alerts';
import Goals from './screens/Goals';
import Grow from './screens/Grow';
import Insights from './screens/Insights';
import Statement from './screens/Statement';
import Receipt from './screens/Receipt';
import Notes from './screens/Notes';
import Learn from './screens/Learn';
import Glossary from './screens/Glossary';
import Help from './screens/Help';
import Main from './screens/Main';
import StockScreen from './screens/Stock';
import { StoreProvider, useStore } from './store';
import { C, NATIVE } from './theme';
import { Frame, T, useTop } from './ui';

SplashScreen.preventAutoHideAsync().catch(() => {});
const navRef = createNavigationContainerRef<Routes>();
const Stack = createNativeStackNavigator<Routes>();
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.white } };

function Root() {
  const { ready, kicked, problem, locked, unlock, touch, account, wide } = useStore(), top = useTop();
  useEffect(() => { if (kicked && navRef.isReady()) navRef.reset({ index: 0, routes: [{ name: 'Auth' }] }); }, [kicked]);
  const [fonts, fontError] = useFonts({ InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold });
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const go = ready && (fonts || !!fontError) && !!size;
  useEffect(() => { if (go) SplashScreen.hideAsync().catch(() => {}); }, [go]);
  // On a computer the app sits in a phone-sized column.
  return (
    <View style={{ flex: 1, backgroundColor: NATIVE ? C.black : '#D9D6D1', alignItems: 'center', justifyContent: 'center' }}>
      <View style={[{ flex: 1, width: '100%', backgroundColor: C.black, overflow: 'hidden' }, !NATIVE && { maxWidth: wide ? 1120 : 440 }]}
        onStartShouldSetResponderCapture={() => { touch(); return false; }}
        onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setSize((s) => (s && s.w === w && s.h === h ? s : { w, h })); }}>
        {go && size && (
          <Frame.Provider value={size}>
            <NavigationContainer ref={navRef} theme={theme} documentTitle={{ formatter: () => APP_NAME }}>
              <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.white } }}>
                <Stack.Screen name="Auth" component={Auth} options={{ animation: 'none', gestureEnabled: false }} />
                <Stack.Screen name="Main" component={Main} options={{ animation: 'none', gestureEnabled: false }} />
                <Stack.Screen name="Stock" component={StockScreen} />
                <Stack.Screen name="Amount" component={Amount} options={{ animation: 'slide_from_bottom' }} />
                <Stack.Screen name="Info" component={Info} />
                <Stack.Screen name="Ask" component={Ask} options={{ animation: 'slide_from_bottom' }} />
                <Stack.Screen name="Details" component={Details} />
                <Stack.Screen name="Admin" component={Admin} />
                <Stack.Screen name="Claim" component={Claim} />
                <Stack.Screen name="Person" component={Person} />
                <Stack.Screen name="Orders" component={Orders} />
                <Stack.Screen name="Security" component={Security} />
                <Stack.Screen name="Support" component={Support} />
                <Stack.Screen name="Verify" component={Verify} />
                <Stack.Screen name="Pin" component={Pin} options={{ animation: 'slide_from_bottom' }} />
                <Stack.Screen name="Plans" component={Plans} />
                <Stack.Screen name="Alerts" component={Alerts} />
                <Stack.Screen name="Goals" component={Goals} />
                <Stack.Screen name="Grow" component={Grow} />
                <Stack.Screen name="Insights" component={Insights} />
                <Stack.Screen name="Statement" component={Statement} />
                <Stack.Screen name="Receipt" component={Receipt} />
                <Stack.Screen name="Notes" component={Notes} />
                <Stack.Screen name="Learn" component={Learn} />
                <Stack.Screen name="Glossary" component={Glossary} />
                <Stack.Screen name="Help" component={Help} />
              </Stack.Navigator>
            </NavigationContainer>
            {locked && <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}><AskPin title={`Hello ${account?.name ?? ''}`} sub="Enter your PIN to open EasyStocks" onOk={unlock} /></View>}
            {!!problem && <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 16, right: 16, top: top + 6, backgroundColor: C.raised, borderRadius: 16, padding: 14 }}><T size={15} color={C.white} style={{ textAlign: 'center' }}>{problem}</T></View>}
          </Frame.Provider>
        )}
      </View>
    </View>
  );
}
/** If a screen ever crashes, people see this instead of a blank page. */
class Safe extends React.Component<{ children: React.ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <View style={{ flex: 1, backgroundColor: C.black, justifyContent: 'center', padding: 28, gap: 12 }}>
        <Text style={{ color: C.white, fontSize: 26 }}>Something broke on this screen</Text>
        <Text style={{ color: C.muteOnBlack, fontSize: 16, lineHeight: 23 }}>Your account is safe. Go back to the start and try again.</Text>
        <Pressable accessibilityRole="button" onPress={() => this.setState({ broken: false })} style={{ backgroundColor: C.white, borderRadius: 28, height: 56, alignItems: 'center', justifyContent: 'center', marginTop: 12 }}><Text style={{ fontSize: 16 }}>Back to the start</Text></Pressable>
      </View>
    );
  }
}
export default function App() {
  return <SafeAreaProvider><Safe><StoreProvider><Root /></StoreProvider></Safe></SafeAreaProvider>;
}
