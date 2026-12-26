import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
export type Mode = 'buy' | 'sell' | 'add' | 'withdraw';
export type Tab = 'Home' | 'Market' | 'Activity' | 'Profile';
export type Routes = {
  Auth: undefined;
  Main: undefined;
  Stock: { sym: string };
  Amount: { mode: Mode; sym?: string };
  Info: { id: string };
};
export const useNav = () => useNavigation<NativeStackNavigationProp<Routes>>();
