// Everything you are likely to change lives here.
/** The test server. Set EXPO_PUBLIC_API_URL to use another one while developing. */
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://easystocks-api.onrender.com';

export const APP_NAME = 'EasyStocks';
export const TAGLINE = 'Own a piece of big companies from $1';
export const DEMO_NAME = 'Chisomo';

/** Kwacha for one US dollar. Starts as a sample and is replaced by the real published rate once the server sends it.
 *  This is a middle rate for information. A bank or authorised dealer will quote a different one. */
export let RATE = 1734;
export const setRate = (r: number) => { if (r > 100 && r < 100000) RATE = Math.round(r * 100) / 100; };
/** Fee on every buy and sell. 0.01 = 1%. */
export const FEE = 0.01;
/** Smallest order, in US cents. */
export const MIN_CENTS = 100;

export const PAY_METHODS = ['Airtel Money', 'TNM Mpamba', 'Bank transfer'];
