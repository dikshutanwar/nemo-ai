import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// Token storage: Keychain/Keystore on device, localStorage on web.
export const tokenStore = {
  async get(): Promise<string | null> {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem('nemo.token') ?? null;
    return SecureStore.getItemAsync('nemo.token');
  },
  async set(token: string) {
    if (Platform.OS === 'web') return globalThis.localStorage?.setItem('nemo.token', token);
    await SecureStore.setItemAsync('nemo.token', token);
  },
  async clear() {
    if (Platform.OS === 'web') return globalThis.localStorage?.removeItem('nemo.token');
    await SecureStore.deleteItemAsync('nemo.token');
  },
};
