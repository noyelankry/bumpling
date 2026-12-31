jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://localhost:1'
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test'
