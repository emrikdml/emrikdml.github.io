// English and Nepali. T('English', 'नेपाली') picks by the chosen language.
let ne = false;
export const setNepali = on => { ne = on; document.documentElement.lang = on ? 'ne' : 'en'; };
export const T = (en, np) => (ne ? np : en);

const TOWN = { Kathmandu: 'काठमाडौं', Lalitpur: 'ललितपुर', Bhaktapur: 'भक्तपुर', Pokhara: 'पोखरा', Bharatpur: 'भरतपुर', Hetauda: 'हेटौंडा', Birgunj: 'वीरगञ्ज', Janakpur: 'जनकपुर', Biratnagar: 'विराटनगर', Itahari: 'इटहरी', Dharan: 'धरान', Birtamod: 'बिर्तामोड', Butwal: 'बुटवल', Bhairahawa: 'भैरहवा', Tansen: 'तानसेन', Ghorahi: 'घोराही', Nepalgunj: 'नेपालगञ्ज', Surkhet: 'सुर्खेत', Dhangadhi: 'धनगढी', Mahendranagar: 'महेन्द्रनगर' };
export const town = t => (ne ? TOWN[t] ?? t : t);

const STATUS = {
  booked: ['Booked', 'बुक भयो'], pickedUp: ['Picked up', 'सामान उठाइयो'], inTransit: ['On the way', 'बाटोमा छ'], atBranch: ['At the local office', 'स्थानीय कार्यालयमा छ'],
  outForDelivery: ['Out for delivery', 'डेलिभरीमा निस्कियो'], delivered: ['Delivered', 'डेलिभर भयो'], deliveryFailed: ['Not delivered', 'डेलिभर हुन सकेन'],
  returning: ['Going back to the sender', 'पठाउनेकहाँ फर्कँदै'], returned: ['Back with the sender', 'पठाउनेले फिर्ता पायो'], cancelled: ['Cancelled', 'रद्द भयो'],
};
export const status = s => T(...STATUS[s]);

const REASON = {
  nobody: ['Nobody was home', 'घरमा कोही थिएन'], phone: ['Phone not answered', 'फोन उठेन'], refused: ['The receiver refused it', 'पाउनेले लिन मानेन'], money: ['The money wasn’t ready', 'पैसा तयार थिएन'], later: ['Asked for another day', 'अर्को दिन भन्नुभयो'],
  road: ['Road blocked', 'बाटो अवरुद्ध'], weather: ['Bad weather', 'खराब मौसम'], strike: ['Strike or bandh', 'बन्द वा हड्ताल'], volume: ['More parcels than usual', 'सामानको चाप'], address: ['Address not clear', 'ठेगाना स्पष्ट भएन'],
};
export const reason = r => (REASON[r] ? T(...REASON[r]) : r);

const ERROR = {
  badNumber: ['Check the number. It is KP and 10 digits.', 'नम्बर जाँच्नुहोस्। KP र १० अङ्क हुनुपर्छ।'], notFound: ['No parcel has that number.', 'यो नम्बरको सामान भेटिएन।'],
  wrongDigits: ['Those digits don’t match the receiver’s or sender’s phone.', 'यी अङ्क पाउने वा पठाउनेको फोनसँग मिलेनन्।'], tooMany: ['Too many tries. Wait a while, then try again.', 'धेरै पटक प्रयास भयो। केही बेर पछि फेरि गर्नुहोस्।'],
  wrongCode: ['Wrong code. Ask the receiver to read it from the SMS.', 'कोड मिलेन। पाउनेलाई SMS हेरेर भन्न लगाउनुहोस्।'], locked: ['Five wrong codes. Call the office to finish this one.', 'पाँच पटक कोड मिलेन। कार्यालयमा फोन गर्नुहोस्।'],
  needName: ['Enter a name.', 'नाम लेख्नुहोस्।'], needMethod: ['Choose cash or QR.', 'नगद वा QR छान्नुहोस्।'], needReason: ['Choose or write a reason.', 'कारण दिनुहोस्।'], needDate: ['Pick a day from today on.', 'आज वा पछिको दिन छान्नुहोस्।'], needNote: ['Write a note or pick a day.', 'सन्देश लेख्नुहोस् वा दिन छान्नुहोस्।'],
  needTown: ['Choose a town. For the receiver’s own town, use “Arrived”.', 'सहर छान्नुहोस्।'], needRider: ['Choose a rider.', 'राइडर छान्नुहोस्।'], needAddress: ['Enter an address, up to 200 letters.', 'ठेगाना लेख्नुहोस्।'], needContents: ['Say what is inside.', 'भित्र के छ लेख्नुहोस्।'],
  badPhone: ['Enter a 10-digit Nepali mobile number, such as 98XXXXXXXX.', '१० अङ्कको मोबाइल नम्बर लेख्नुहोस्।'], badWeight: ['Weight must be over 0 and up to 100 kg.', 'तौल ० भन्दा बढी र १०० केजीसम्म हुनुपर्छ।'], badMoney: ['Check the amounts.', 'रकम जाँच्नुहोस्।'],
  stale: ['Someone else just changed this parcel. Here is the latest.', 'यो सामान अरूले भर्खरै बदल्यो। नयाँ जानकारी हेर्नुहोस्।'], notNow: ['That step isn’t possible right now.', 'यो काम अहिले गर्न मिल्दैन।'], notYours: ['This parcel isn’t on your list any more.', 'यो सामान अब तपाईंको सूचीमा छैन।'], officeOnly: ['Only the office can do that.', 'यो कार्यालयले मात्र गर्न सक्छ।'],
  wrongLogin: ['The phone number or password is wrong.', 'फोन नम्बर वा पासवर्ड मिलेन।'], loggedOut: ['Log in again.', 'फेरि लगइन गर्नुहोस्।'], shortPassword: ['The password needs at least 8 characters.', 'पासवर्ड कम्तीमा ८ अक्षर हुनुपर्छ।'], phoneTaken: ['That phone number already has a login.', 'यो नम्बरमा पहिल्यै लगइन छ।'], notYourself: ['You can’t switch yourself off.', 'आफैंलाई बन्द गर्न मिल्दैन।'],
  needSetupKey: ['Enter the setup key from the server settings.', 'सर्भरको सेटअप की लेख्नुहोस्।'], offline: ['No connection. Nothing was changed. Try again.', 'इन्टरनेट छैन। केही बदलिएको छैन। फेरि प्रयास गर्नुहोस्।'], server: ['The server had a problem. Try again in a minute.', 'सर्भरमा समस्या भयो। एकछिनमा फेरि गर्नुहोस्।'],
};
export const error = e => T(...(ERROR[e.code] ?? ERROR.server));

// Spelled out here because many phones have no Nepali date names. Days are the ordinary (AD) calendar, in Nepal time.
const DAYS = [['Sun', 'आइत'], ['Mon', 'सोम'], ['Tue', 'मंगल'], ['Wed', 'बुध'], ['Thu', 'बिही'], ['Fri', 'शुक्र'], ['Sat', 'शनि']];
const MONTHS = [['Jan', 'जनवरी'], ['Feb', 'फेब्रुअरी'], ['Mar', 'मार्च'], ['Apr', 'अप्रिल'], ['May', 'मे'], ['Jun', 'जुन'], ['Jul', 'जुलाई'], ['Aug', 'अगस्ट'], ['Sep', 'सेप्टेम्बर'], ['Oct', 'अक्टोबर'], ['Nov', 'नोभेम्बर'], ['Dec', 'डिसेम्बर']];
const digits = s => (ne ? String(s).replace(/\d/g, c => '०१२३४५६७८९'[c]) : String(s));
const date = d => `${digits(d.getUTCDate())} ${T(...MONTHS[d.getUTCMonth()])}`;
export const day = iso => { const d = new Date(iso); return `${T(...DAYS[d.getUTCDay()])} ${date(d)}`; };
export const when = iso => {
  const d = new Date(Date.parse(iso) + 345 * 60000), hour = d.getUTCHours(), time = `${hour % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  return `${date(d)}, ${ne ? `${hour < 4 ? 'राति' : hour < 12 ? 'बिहान' : hour < 16 ? 'दिउँसो' : hour < 20 ? 'साँझ' : 'राति'} ${digits(time)}` : `${time} ${hour < 12 ? 'am' : 'pm'}`}`;
};
export const rs = n => T('Rs ', 'रु ') + digits(n.toLocaleString('en-IN'));
