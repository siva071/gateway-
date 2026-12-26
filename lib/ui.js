'use client';
import { useCallback, useEffect, useState } from 'react';

const T = {
  idT: ['ఇప్పుడు మీ ఐడీ కార్డ్', 'Now your ID card'], sayId: ['మీ ఐడీ కార్డ్‌ని బాక్స్ లోపల పట్టుకోండి. ఫోటో దానంతట అదే తీస్తుంది.', 'Please hold your ID card inside the box. The photo is taken automatically.'], idTip: ['ఆధార్ అయితే మొదటి 8 అంకెలను వేలితో కప్పండి. కార్డ్ ఫోటో అడ్మిన్‌కి మాత్రమే కనిపిస్తుంది, 30 రోజుల తర్వాత తొలగిపోతుంది.', 'If it is Aadhaar, cover the first 8 digits with a finger. Only the admin sees this photo, and it is deleted after 30 days.'],
  c_show: ['కార్డ్‌ని బాక్స్ లోపల చూపించండి', 'Show the card inside the box'], c_closer: ['కార్డ్‌ని దగ్గరికి, స్పష్టంగా పట్టుకోండి', 'Hold the card closer, so the print is clear'], c_hold: ['అలాగే పట్టుకోండి', 'Hold it still'], takeId: ['కార్డ్ ఫోటో తీయండి', 'Take card photo'], retakeId: ['కార్డ్ మళ్ళీ తీయండి', 'Retake card'], yourFace: ['మీ ఫోటో', 'Your photo'], idCard: ['ఐడీ కార్డ్', 'ID card'],
  idRuleT: ['ఐడీ కార్డ్ ఫోటో', 'ID card photo'], idMust: ['ప్రతి విజిటర్ దగ్గర తీసుకోవాలి', 'Take it from every visitor'], idOff: ['అడగవద్దు', 'Do not ask for it'], idKeep: ['కార్డ్ ఫోటోలు అడ్మిన్‌కి మాత్రమే కనిపిస్తాయి, 30 రోజుల తర్వాత తొలగిపోతాయి.', 'Only the admin sees card photos. They are deleted after 30 days.'], idGone: ['చూపించారు, ఫోటో తొలగించబడింది', 'Shown, photo deleted'], idNone: ['తీసుకోలేదు', 'Not taken'], idView: ['ఫోటో తెరవండి', 'Open photo'], e_id: ['ఐడీ కార్డ్ ఫోటో కావాలి', 'A photo of your ID card is needed'],
  havePass: ['పాస్ కోడ్ ఉంది', 'I have a pass'], passT: ['మీ 6 అంకెల పాస్ కోడ్', 'Your 6-digit pass code'], askPass: ['మీ ఆరు అంకెల పాస్ కోడ్ చెప్పండి, లేదా నొక్కండి.', 'Please say or tap your six digit pass code.'], e_pass: ['ఈ కోడ్ పనిచేయదు. తప్పు, వాడేసింది లేదా గడువు ముగిసింది.', 'This code does not work. It is wrong, already used or out of date.'], e_passlock: ['చాలాసార్లు తప్పు కోడ్. లోపలికి నొక్కి వివరాలు ఇవ్వండి.', 'Too many wrong codes. Go back, choose Coming in and give your details.'], e_refused: ['అనుమతి లేదు. ఓనర్‌కి ఫోన్ చేయండి.', 'Access denied. Please call the resident.'],
  passFor: ['గెస్ట్ పాస్', 'Guest pass'], s_1: ['ఫోటో', 'Photo'], s_2: ['ఐడీ కార్డ్', 'ID card'], s_3: ['వివరాలు', 'Details'],
  expect: ['గెస్ట్ వస్తున్నారా?', 'Expecting someone?'], expectS: ['కోడ్ పంపండి. గేట్ దగ్గర ఆ కోడ్ చెప్తే, మీ అనుమతి కోసం ఆగకుండా లోపలికి రావచ్చు. ఒక్కసారే పనిచేస్తుంది.', 'Send them a code. At the gate it lets them in without waiting for you. It works once.'], guestName: ['గెస్ట్ పేరు', "Guest's name"], validFor: ['ఎప్పటివరకు', 'Valid'], d1: ['ఈరోజు', 'Today'], d3: ['3 రోజులు', '3 days'], d7: ['7 రోజులు', '7 days'], makePass: ['కోడ్ ఇవ్వండి', 'Make code'], share: ['పంపండి', 'Share'], copied: ['కాపీ అయింది', 'Copied'], until: ['వరకు', 'until'], e_guest: ['గెస్ట్ పేరు రాయండి', "Enter the guest's name"], e_many: ['ఒకేసారి 20 కోడ్‌లు మాత్రమే', 'Only 20 open codes at a time'],
  longT: ['ఎక్కువసేపు లోపల ఉన్నారు', 'Inside for a long time'], longTag: ['ఎక్కువసేపు', 'Long stay'], longRule: ['ఎక్కువసేపు ఉంటే హెచ్చరించు', 'Long-stay warning after'], hours: ['గంటలు', 'hours'],
  reports: ['రిపోర్ట్‌లు', 'Reports'], days7: ['7 రోజులు', 'Last 7 days'], days30: ['30 రోజులు', 'Last 30 days'], withPass: ['పాస్‌తో వచ్చారు', 'With a guest pass'], avgStay: ['సగటు సమయం', 'Average time inside'], perDay: ['రోజుకి విజిటర్లు', 'Visitors per day'], perHour: ['ఏ సమయంలో వస్తారు', 'What time they arrive'], topFlats: ['ఎక్కువ విజిటర్లు వచ్చిన ఫ్లాట్లు', 'Flats with most visitors'], asTable: ['టేబుల్‌గా చూడండి', 'Show as table'], noReport: ['ఈ రోజుల్లో విజిటర్లు లేరు', 'No visitors in these days'], yes: ['అవును', 'Yes'],
  voiceT: ['మీ వాయిస్', 'Your voice'], sayVoice: ['ఇప్పుడు మీ పేరు, ఎందుకు వచ్చారో చెప్పండి. ఇది రికార్డ్ అవుతుంది.', 'Now please say your name and why you came. This is recorded.'], voiceTip: ['మీ వాయిస్ రికార్డ్ అవుతుంది. అడ్మిన్ మాత్రమే వినగలరు, 30 రోజుల తర్వాత తొలగిపోతుంది.', 'Your voice is recorded. Only the admin can hear it, and it is deleted after 30 days.'], recording: ['రికార్డ్ అవుతోంది, మాట్లాడండి', 'Recording, please speak'], voiceRec: ['వాయిస్ రికార్డింగ్', 'Voice recording'], voiceOn: ['ప్రతి విజిటర్‌ది రికార్డ్ చేయాలి', 'Record every visitor'], voiceOff: ['రికార్డ్ చేయవద్దు', 'Do not record'], voiceKeep: ['5 సెకన్లు. అడ్మిన్ మాత్రమే వినగలరు, 30 రోజుల తర్వాత తొలగిపోతుంది.', '5 seconds. Only the admin can hear it. Deleted after 30 days.'], noAudio: ['రికార్డింగ్ లేదు', 'No recording'],
  photoFirst: ['ముందు మీ ఫోటో', 'First, your photo'], next: ['తర్వాత', 'Next'], details: ['మీ వివరాలు', 'Your details'], room: ['రూమ్ / ఫ్లాట్ నంబర్', 'Room / flat number'], reason: ['దేనికోసం వచ్చారో రాయండి', 'Write why you came'], noPhoto: ['ఫోటో లేకుండా కొనసాగండి', 'Continue without a photo'],
  h_look: ['కెమెరా వైపు చూడండి', 'Look at the camera'], h_closer: ['కొంచెం దగ్గరికి రండి', 'Come a little closer'], h_center: ['ముఖం మధ్యలో పెట్టండి', 'Move your face to the middle'], h_hold: ['అలాగే ఉండండి', 'Hold still'], h_manual: ['కింద బటన్ నొక్కి ఫోటో తీయండి', 'Press the button to take the photo'],
  sayLook: ['కెమెరా వైపు చూడండి. ఫోటో దానంతట అదే తీస్తుంది.', 'Please look at the camera. The photo is taken automatically.'],
  askRoom: ['ఏ రూమ్ నంబర్‌కి వచ్చారు?', 'Which room number are you visiting?'], askName: ['మీ పేరేంటి?', 'What is your name?'], askPhone: ['మీ పది అంకెల ఫోన్ నంబర్ చెప్పండి.', 'Please say your ten digit phone number.'], askWhy: ['మీరు ఎందుకోసం వచ్చారు?', 'Why have you come?'],
  sayAgain: ['అర్థం కాలేదు.', 'Sorry, I did not get that.'], sayConfirm: ['తప్పు ఉంటే స్క్రీన్ ముట్టుకోండి.', 'If something is wrong, touch the screen.'], sayMissing: ['మిగిలిన వివరాలు టైప్ చేయండి.', 'Please type the details that are missing.'], sayType: ['మీ వివరాలు టైప్ చేయండి.', 'Please type your details.'],
  send: ['సేవ్ చేసి లోపలికి', 'Save and enter'], saving: ['సేవ్ అవుతోంది. తప్పు ఉంటే స్క్రీన్ ముట్టుకోండి.', 'Saving. Touch the screen if something is wrong.'],
  latest: ['తాజా అప్‌డేట్', 'Latest update'], entryAsk: ['ఓనర్ అనుమతి ఇచ్చాకే లోపలికి పంపు', 'Let visitors in only after the resident approves'], entered: ['వచ్చారు', 'has come in'],
  heard: ['విన్నది', 'Heard'],
  allRequired: ['అన్నీ తప్పనిసరి', 'All details are required'], typeThis: ['దీన్ని టైప్ చేయండి.', 'Please type this one.'],
  today: ['ఈరోజు', 'Today'], visitorsTab: ['విజిటర్లు', 'Visitors'], settings: ['సెట్టింగ్స్', 'Settings'], insideNow: ['ఇప్పుడు లోపల', 'Inside now'], cameToday: ['ఈరోజు వచ్చారు', 'Came today'], leftToday: ['ఈరోజు వెళ్ళారు', 'Left today'], waitingNow: ['అనుమతి కోసం', 'Waiting'],
  nobodyInside: ['ఇప్పుడు లోపల విజిటర్లు ఎవరూ లేరు', 'No visitors are inside'], recent: ['ఈరోజు వచ్చినవాళ్ళు', "Today's visitors"], noneToday: ['ఈరోజు ఇంకా ఎవరూ రాలేదు', 'Nobody has come today yet'], markLeft: ['వెళ్ళారని నమోదు చేయండి', 'Mark as left'], since: ['నుంచి', 'since'],
  search: ['పేరు, ఫోన్, ఫ్లాట్ వెతకండి', 'Search name, phone, flat or reason'], record: ['విజిటర్ రికార్డ్', 'Visitor record'], residentOf: ['ఓనర్', 'Resident'], stayed: ['ఉన్న సమయం', 'Time inside'], stillIn: ['ఇంకా లోపలే ఉన్నారు', 'Still inside'], asked: ['గేట్ దగ్గరికి వచ్చిన సమయం', 'Arrived at gate'], allVisits: ['ఈ నంబర్‌తో అన్ని రాకలు', 'All visits with this number'], close: ['మూసేయండి', 'Close'],
  entryRule: ['ఎంట్రీ ఎలా ఇవ్వాలి', 'How visitors get in'], ruleAuto: ['వివరాలు ఇవ్వగానే లోపలికి', 'Let in as soon as the details are saved'], ruleAsk: ['ఓనర్ అనుమతి ఇచ్చాకే లోపలికి', 'Let in only after the resident approves'], gateNote: ['గేట్ టాబ్లెట్‌లో ఒకసారి ఇవ్వాలి. ఫ్లాట్ పిన్ వేరే.', 'Entered once on the gate tablet. Flats have their own PINs.'], newGate: ['గేట్ పిన్ మార్చండి', 'Change gate PIN'], pages: ['పేజీలు', 'Pages'], openGate: ['గేట్ స్క్రీన్', 'Gate screen'], openOwner: ['ఓనర్ పేజీ', 'Resident page'], alertsT: ['అలర్ట్‌లు', 'Alerts'], alertsOn: ['ఆన్‌లో ఉన్నాయి. ఈ పేజీ తెరిచి ఉంటేనే వస్తాయి.', 'On, while this page is open.'], alertsOff: ['బ్రౌజర్‌లో ఆఫ్‌లో ఉన్నాయి.', 'Turned off in the browser.'],
  goOn: ['మిగిలిన అంకెలు చెప్పండి.', 'Please say the remaining digits.'],
  thanks: ['థాంక్యూ', 'Thank you'], last4: ['ఫోన్ నంబర్ చివరి 4 అంకెలు', 'Last 4 digits of your phone'], askLast4: ['మీ ఫోన్ నంబర్ చివరి నాలుగు అంకెలు చెప్పండి.', 'Please say the last four digits of your phone number.'], whoAreYou: ['మీ పేరు నొక్కండి', 'Tap your name'], erase: ['చెరిపేయి', 'Erase'], e_last4: ['4 అంకెలు ఇవ్వండి', 'Enter 4 digits'],
  camStuck: ['కెమెరా జవాబు ఇవ్వట్లేదు. కెమెరా వాడే వేరే యాప్‌లు (Zoom, OBS, ManyCam) మూసి, Chrome పూర్తిగా మూసి మళ్ళీ తెరవండి.', 'The camera is not answering. Close other apps that use it (Zoom, OBS, ManyCam), then close Chrome completely and open it again.'],
  camBusy: ['కెమెరా తెరుచుకోలేదు. వేరే యాప్ వాడుతుంటే అది మూసి మళ్ళీ ప్రయత్నించండి.', 'The camera did not open. Close any other app that uses it, then try again.'], camSwap: ['కెమెరా మార్చండి', 'Switch camera'], soundOn: ['సౌండ్ కోసం ఒకసారి నొక్కండి', 'Tap once for sound'],
  standHere: ['కెమెరా ముందు నిలబడండి. దానంతట అదే మొదలవుతుంది.', 'Stand in front of the camera. It starts by itself.'], startAuto: ['ఆటోమేటిక్ గేట్ మొదలుపెట్టండి', 'Start the automatic gate'], askWay: ['స్వాగతం. లోపలికి వస్తున్నారా, బయటికి వెళ్తున్నారా? పాస్ కోడ్ ఉంటే పాస్ అని, ఫ్లాట్ ఓనర్ అయితే ఫ్లాట్ ఓనర్ అని చెప్పండి.', 'Welcome. Are you coming in, or going out? If you have a pass code, say pass. If you live here, say flat owner.'], askFlat: ['మీ ఫ్లాట్ నంబర్ చెప్పండి.', 'What is your flat number?'], enterPin: ['మీ ఫ్లాట్ పిన్ నొక్కండి.', 'Enter the PIN of your flat.'], residentIs: ['ఫ్లాట్ ఓనర్', 'Flat owner'],
  sayGranted: ['అనుమతి ఉంది. లోపలికి రండి.', 'Access granted. Please come in.'], sayDenied: ['అనుమతి లేదు. ఓనర్‌కి ఫోన్ చేయండి.', 'Access denied. Please call the resident.'], noSuch: ['ఈ రూమ్ లేదు:', 'There is no room'], noFlatS: ['ఆ రూమ్ నంబర్ ఇక్కడ లేదు', 'That room number does not exist here'],
  block: ['ఈ నంబర్‌ని బ్లాక్ చేయండి', 'Block this number'], unblock: ['బ్లాక్ తీసేయండి', 'Unblock this number'], isBlocked: ['బ్లాక్ అయిన నంబర్. గేట్ దగ్గర అనుమతి రాదు.', 'Blocked. This number is refused at the gate.'],
  listening: ['వింటున్నాను, చెప్పండి', 'Listening, please speak'], speaking: ['ప్రశ్న వినండి', 'Listen to the question'], typeInstead: ['టైప్ చేస్తాను', 'Type instead'], voiceStart: ['నోటితో చెప్పండి', 'Answer by voice'], noVoice: ['ఈ బ్రౌజర్‌లో వాయిస్ పనిచేయదు. టైప్ చేయండి.', 'Voice does not work in this browser. Please type.'], micBlocked: ['మైక్ పనిచేయలేదు. అనుమతి ఇచ్చి మళ్ళీ ప్రయత్నించండి, లేదా టైప్ చేయండి.', 'The microphone did not work. Allow it and try again, or type.'],
  welcome: ['స్వాగతం', 'Welcome'], coming: ['లోపలికి', 'Coming in'], leaving: ['బయటికి', 'Going out'],
  comingSub: ['ఫోటో, వివరాలు ఇవ్వండి', 'Give your photo and details'], leavingSub: ['ఫోన్ నంబర్ చివరి 4 అంకెలు చాలు', 'Just the last 4 digits of your phone'],
  flat: ['ఫ్లాట్', 'Flat'], pick: ['ఎంచుకోండి', 'Choose'], name: ['మీ పేరు', 'Your name'], phone: ['ఫోన్ నంబర్', 'Phone number'],
  purpose: ['దేనికోసం వచ్చారు', 'Reason for visit'], guest: ['గెస్ట్', 'Guest'], delivery: ['డెలివరీ', 'Delivery'], service: ['రిపేర్ / సర్వీస్', 'Repair / service'], other: ['ఇతర', 'Other'],
  photo: ['ఫోటో తీయండి', 'Take photo'], retake: ['మళ్ళీ తీయండి', 'Retake'], noCam: ['కెమెరా అందుబాటులో లేదు.', 'Camera not available.'],
  camWait: ['కెమెరా తెరుస్తున్నాం. అడిగితే Allow ఇవ్వండి.', 'Opening the camera. If asked, choose Allow.'], camDenied: ['కెమెరాకి అనుమతి లేదు. అడ్రస్ బార్ పక్కన ఉన్న ఐకాన్ నొక్కి Camera కి Allow ఇవ్వండి.', 'Camera is blocked. Tap the icon beside the address bar and allow Camera.'], camRetry: ['కెమెరా మళ్ళీ ప్రయత్నించండి', 'Try the camera again'], photoFile: ['ఫోన్ కెమెరాతో తీయండి', 'Use the phone camera'],
  ask: ['ఓనర్‌ని అడగండి', 'Ask the resident'], back: ['వెనక్కి', 'Back'], cancel: ['రద్దు చేయండి', 'Cancel'], done: ['సరే', 'Done'],
  waiting: ['ఓనర్ జవాబు కోసం చూస్తున్నాం', 'Waiting for the resident'], waitSub: ['దయచేసి ఇక్కడే ఉండండి', 'Please wait here'],
  approvedT: ['అనుమతి ఉంది. లోపలికి రండి', 'Access granted'], approvedS: ['వెళ్ళేటప్పుడు మీ ఫోన్ నంబర్ చివరి 4 అంకెలు ఇవ్వండి', 'When you leave, give the last 4 digits of your phone'],
  deniedT: ['అనుమతి లేదు', 'Access denied'], expiredT: ['ఓనర్ జవాబు ఇవ్వలేదు', 'The resident did not answer'], callS: ['ఓనర్‌కి నేరుగా ఫోన్ చేయండి', 'Please call the resident directly'],
  bye: ['ధన్యవాదాలు', 'Thank you'], byeS: ['మీరు వెళ్ళిన సమయం నమోదైంది', 'Your exit time is recorded'], markOut: ['బయటికి వెళ్తున్నాను', 'I am leaving'],
  approve: ['రానివ్వండి', 'Let in'], deny: ['వద్దు', 'Do not let in'], atGate: ['గేట్ దగ్గర ఉన్నారు', 'At the gate'], nobody: ['గేట్ దగ్గర ఎవరూ లేరు', 'Nobody at the gate'], nobodyS: ['ఎవరైనా వస్తే ఇక్కడ కనిపిస్తారు', 'Visitors for you will appear here'],
  history: ['ఇంతకు ముందు వచ్చినవాళ్ళు', 'Earlier visitors'], alerts: ['అలర్ట్‌లు ఆన్ చేయండి', 'Turn on alerts'], logout: ['లాగౌట్', 'Log out'], login: ['లాగిన్', 'Log in'],
  gateLogin: ['గేట్ టాబ్లెట్ సెటప్', 'Set up gate tablet'], ownerLogin: ['ఓనర్ లాగిన్', 'Resident login'], adminLogin: ['అడ్మిన్ లాగిన్', 'Admin login'], pin: ['పిన్', 'PIN'], password: ['పాస్‌వర్డ్', 'Password'],
  addVisitor: ['+ విజిటర్‌ని చేర్చండి', '+ Add visitor'], visitors: ['విజిటర్లు', 'Visitors'],
  register: ['రిజిస్టర్', 'Register'], flats: ['ఫ్లాట్లు', 'Flats'], from: ['నుంచి', 'From'], to: ['వరకు', 'To'], all: ['అన్నీ', 'All'], insideOnly: ['ఇప్పుడు లోపల ఉన్నవాళ్ళు మాత్రమే', 'Only people inside now'], csv: ['CSV డౌన్‌లోడ్', 'Download CSV'],
  visitor: ['విజిటర్', 'Visitor'], in: ['ఇన్', 'In'], out: ['ఔట్', 'Out'], status: ['స్టేటస్', 'Status'], none: ['ఎంట్రీలు లేవు', 'No entries'],
  gatePin: ['గేట్ టాబ్లెట్ పిన్', 'Gate tablet PIN'],
  resident: ['ఓనర్ పేరు', 'Resident name'], addFlat: ['ఫ్లాట్ చేర్చండి', 'Add flat'], reset: ['కొత్త పిన్', 'New PIN'], remove: ['తీసేయండి', 'Remove'], sure: ['నిజంగా తీసేయాలా?', 'Remove for sure?'], noFlats: ['ముందు ఒక ఫ్లాట్ చేర్చండి', 'Add your first flat to begin'], pinOnce: ['ఈ పిన్ ఓనర్‌కి ఇవ్వండి. మళ్ళీ చూపించదు.', 'Give this PIN to the resident. It will not be shown again.'],
  pending: ['వేచి ఉన్నారు', 'Waiting'], approved: ['లోపల', 'Inside'], left: ['వెళ్ళారు', 'Left'], denied: ['అనుమతి లేదు', 'Refused'], expired: ['జవాబు లేదు', 'No answer'], cancelled: ['రద్దు', 'Cancelled'],
  gateHelp: ['ఇక్కడ గేట్ టాబ్లెట్ పిన్ ఇవ్వాలి, ఫ్లాట్ పిన్ కాదు. అది అడ్మిన్ పేజీలో Settings లో ఉంటుంది.', 'This needs the gate tablet PIN, not the PIN of a flat. It is on the admin page, under Settings.'], iAdmin: ['నేను అడ్మిన్', 'I am the admin'], iOwner: ['ఫ్లాట్ ఓనర్', 'Flat owner'],
  showPw: ['టైప్ చేసింది చూపించు', 'Show what I typed'], wrongPw: ['పాస్‌వర్డ్ తప్పు', 'Wrong password'], e_not_set: ['సర్వర్‌లో ADMIN_PASSWORD సెట్ చేయలేదు', 'ADMIN_PASSWORD is not set on the server'],
  e_wrong: ['నంబర్ లేదా పిన్ తప్పు', 'Those details are not right'], e_locked: ['చాలాసార్లు తప్పు. కాసేపు ఆగి ప్రయత్నించండి, లేదా అడ్మిన్‌ని కొత్త పిన్ అడగండి.', 'Too many wrong tries. Wait a while, or ask the admin for a new PIN.'], e_name: ['పేరు రాయండి', 'Enter your name'], e_phone: ['సరైన 10 అంకెల నంబర్ ఇవ్వండి', 'Enter a valid 10-digit mobile number'], e_flat: ['ఫ్లాట్ ఎంచుకోండి', 'Choose a flat'], e_missing: ['అన్ని వివరాలు ఇవ్వండి', 'Fill in all the details'], e_exists: ['ఈ ఫ్లాట్ ఇప్పటికే ఉంది', 'This flat already exists'], e_not_inside: ['ఈ నంబర్‌తో లోపల ఎవరూ లేరు', 'Nobody inside has this number'], e_closed: ['ఈ రిక్వెస్ట్ ముగిసింది', 'This request has already closed'], e_net: ['కనెక్ట్ కాలేదు. మళ్ళీ ప్రయత్నించండి.', 'Could not connect. Try again.'],
};

export function useLang() {
  const [lang, setLang] = useState('en');
  useEffect(() => { try { setLang(localStorage.getItem('gateway_lang') || 'en'); } catch {} }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const t = (k) => T[k]?.[lang === 'te' ? 0 : 1] ?? k;
  // A visitor's own words are shown exactly as typed.
  const why = (p) => (p === 'resident' ? t('residentIs') : ['guest', 'delivery', 'service', 'other'].includes(p) ? t(p) : p);
  const e = (code) => t(T[`e_${code}`] ? `e_${code}` : 'e_net');
  const flip = () => { const n = lang === 'te' ? 'en' : 'te'; setLang(n); try { localStorage.setItem('gateway_lang', n); } catch {} };
  return { t, e, why, lang, Toggle: <button className="link" onClick={flip}>{lang === 'te' ? 'English' : 'తెలుగు'}</button> };
}

export async function api(url, method = 'GET', body) {
  let r;
  try { r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) }); } catch { throw new Error('net'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'net');
  return d;
}

export function useSession(role) {
  const [me, setMe] = useState(undefined); // undefined = checking, null = logged out
  const refresh = useCallback(() => api(`/api/login?role=${role}`).then(setMe, () => setMe(null)), [role]);
  useEffect(() => { refresh(); }, [refresh]);
  const logout = async () => { await api(`/api/login?role=${role}`, 'DELETE').catch(() => {}); setMe(null); };
  return { me, refresh, logout, expired: () => setMe(null) };
}

// Loads a new version by itself: at once when `idle`, otherwise when the person comes back to the page.
export function useFresh(idle) {
  useEffect(() => {
    const check = async () => { try { const { v } = await api('/api/version'); if (v && v !== process.env.NEXT_PUBLIC_BUILD) location.reload(); } catch {} };
    const back = () => { if (document.visibilityState === 'visible') check(); };
    const id = idle ? setInterval(check, 60000) : null;
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', back); };
  }, [idle]);
}

export function Login({ role, onDone, lang: { t, e, Toggle } }) {
  const [error, setError] = useState(''), [show, setShow] = useState(false);
  const submit = async (ev) => {
    ev.preventDefault(); setError('');
    const f = new FormData(ev.currentTarget);
    try { await api('/api/login', 'POST', { role, flat: f.get('flat'), secret: f.get('secret') }); onDone(); } catch (x) { setError(role === 'admin' && x.message === 'wrong' ? t('wrongPw') : e(x.message)); }
  };
  return <main className="narrow"><div className="bar"><b className="brand">Gateway</b>{Toggle}</div>
    <h1>{t(`${role}Login`)}</h1>
    <form onSubmit={submit}>
      {role === 'owner' && <label>{t('flat')}<input name="flat" required autoComplete="username" autoCapitalize="characters" /></label>}
      <label>{t(role === 'admin' ? 'password' : role === 'gate' ? 'gatePin' : 'pin')}<input name="secret" type={show ? 'text' : 'password'} required inputMode={role === 'admin' ? 'text' : 'numeric'} autoComplete="current-password" /></label>
      <label className="check"><input type="checkbox" checked={show} onChange={(ev) => setShow(ev.target.checked)} />{t('showPw')}</label>
      <p className="error" role="alert">{error}</p>
      <button className="primary">{t('login')}</button>
    </form>
    {role === 'gate' && <div className="else"><p>{t('gateHelp')}</p><a className="button" href="/admin">{t('iAdmin')}</a><a className="button" href="/owner">{t('iOwner')}</a></div>}</main>;
}

// The short note about one visit, for the resident and the admin.
export function noteOf(v, flat, lang, why) {
  if (v.purpose === 'resident') return lang === 'te' ? `ఫ్లాట్ ${flat} ఓనర్ ${v.name}. ఇన్ ${time(v.in_at)}, ఔట్ ${time(v.out_at)}.` : `Flat owner ${v.name}, flat ${flat}. In ${time(v.in_at)}, out ${time(v.out_at)}.`;
  const reason = why(v.purpose), said = lang === 'te'
    ? `${v.name}, ఫ్లాట్ ${flat} కి వచ్చారు. కారణం: ${reason}.` : `${v.name} came to flat ${flat}. Reason: ${reason}.`;
  if (!v.in_at) return said;
  return `${said} ${lang === 'te' ? 'ఇన్' : 'In'} ${time(v.in_at)}${v.out_at ? `, ${lang === 'te' ? 'ఔట్' : 'out'} ${time(v.out_at)}` : ''}.`;
}
// Android Chrome does not allow this constructor; the page itself still updates.
export function notify(title, body) { try { if (Notification.permission === 'granted') new Notification(title, { body }); } catch {} }

export const time = (d) => d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '–';
export const clock = (d) => d ? new Date(d).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }) : '–';
export const stay = (v) => { const m = Math.max(0, Math.round((new Date(v.out_at ?? Date.now()) - new Date(v.in_at)) / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
export const istDay = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
export const statusOf = (v) => v.status === 'approved' && v.out_at ? 'left' : v.status;
