const { userAgent, maxTouchPoints } = window.navigator;
const IS_IPAD_WITH_DESKTOP_AGENT = /macintosh/i.test(userAgent) && maxTouchPoints > 1;

export const IS_ANDROID = /android/i.test(userAgent);

export const IS_IOS = /iphone|ipad|ipod/i.test(userAgent) || IS_IPAD_WITH_DESKTOP_AGENT;
