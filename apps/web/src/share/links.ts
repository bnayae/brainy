/** Whether the line of the store goes out with a picture. Until the app is open to everyone there, only testers can use it. */
const withStore: boolean = true;
/**
 * Where whoever gets a picture can find the app. They are here and nowhere else. An empty one isn't shown.
 */
export const store = withStore ? "https://play.google.com/store/apps/details?id=com.eshet.byebored" : "";
export const site = "https://byebored.vercel.app";
