// Everything you are likely to change lives here.
/** The test server. Set EXPO_PUBLIC_API_URL to use another one while developing. */
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://easystocks-api.onrender.com';

export const APP_NAME = 'EasyStocks';
export const TAGLINE = 'Own a piece of big companies from $1';
export const DEMO_NAME = 'Chisomo';

/** Kwacha for one US dollar. Sample rate for the demo; replace with your authorised dealer's rate. */
export const RATE = 1750;
/** Fee on every buy and sell. 0.01 = 1%. */
export const FEE = 0.01;
/** Smallest order, in US cents. */
export const MIN_CENTS = 100;

/** Shown in the help centre once you fill it in, for example a phone number or email. */
export const SUPPORT = '';

export const PAY_METHODS = ['Airtel Money', 'TNM Mpamba', 'Bank transfer'];
