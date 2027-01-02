// Where the game's server is: a Supabase project. This key is the publishable one, which is made to be
// shipped inside the app. It can do nothing by itself: the server checks every request. Never put any other key here.
export const SERVER_URL = process.env.EXPO_PUBLIC_SERVER_URL ?? 'https://vwrwwtdjyvdfnucfmfpx.supabase.co';
export const SERVER_KEY = process.env.EXPO_PUBLIC_SERVER_KEY ?? 'sb_publishable_SRm46E8SltNm-z9GRQhZ2Q_kMdacjnf';
