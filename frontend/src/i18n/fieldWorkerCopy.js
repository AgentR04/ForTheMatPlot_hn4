export const fieldWorkerCopy = {
  en: {
    languageName: 'English',
    traceabilityLabel: 'Traceability',
    liveLabel: 'LIVE',
    anomalyAlertsTitle: 'Anomaly Alerts',
    noOpenAnomalies: 'No open anomalies',
    notificationsPanelTitle: 'Notifications',
    noNotifications: 'No notifications',
    notificationsUnread: (n) => `${n} new`,
    markAllNotificationsReadLabel: 'Mark all read',
    resetNotificationsReadLabel: 'Mark all unread',
    markAsReadLabel: 'Mark read',
    profileModalTitle: 'My profile',
    profileRoleLabel: 'Role',
    profileEmailLabel: 'Email',
    profileWorkerIdLabel: 'Worker ID',
    profileCloseLabel: 'Close',
    profileDetailsHeading: 'Account details',
    myProfileLabel: 'My Profile',
    // Topbar / headings
    myTasksTitle: 'My Tasks',
    scanTitle: 'Scan Collection Point',
    // Sidebar / mobile tab labels (keep short for mobile)
    tasksTabLabelShort: 'Tasks',
    scanTabLabelShort: 'Scan',
    tasksTabLabelLong: 'My Tasks',
    scanTabLabelLong: 'Scan Bin',

    /** Explains queue vs quick-scan entry points (Tasks page, Scan page, nav tooltips). */
    tasksScreenHelp:
      'My Tasks is your assigned route for today—use Navigate and Log Pickup for each stop. Scan Bin is for logging a pickup at a specific bin (for example after scanning a QR) when that bin is not on your task list.',
    scanScreenHelp:
      'You are logging a collection for this bin ID. For stops your supervisor assigned for today, use My Tasks instead so pickups stay linked to your route.',
    tasksSectionOneLiner: 'My Tasks shows your assigned pickups for today and lets you navigate and log each stop.',
    scanSectionOneLiner: 'Scan Bin quickly logs one specific bin pickup, usually after scanning a QR code.',
    tasksNavTooltip: 'Assigned pickups for today (your route)',
    scanNavTooltip: 'Quick log for one bin / after QR scan',

    // Sidebar role badge + common controls
    workerRoleBadgeLabel: 'Field Worker',
    signOutLabel: 'Sign out',
    expandSidebarLabel: 'Expand sidebar',
    collapseSidebarLabel: 'Collapse sidebar',
    collapseLabel: 'Collapse',
    lightModeLabel: 'Light mode',
    darkModeLabel: 'Dark mode',

    goodMorning: (name) => `Good morning, ${name} 👋`,
    dateLine: 'Wednesday, 25 March 2026',
    workerZoneBadge: 'Field Worker · Andheri Zone',

    todayTasks: (n) => `Today\'s Tasks · ${n} remaining`,

    allDoneTitle: 'All pickups logged for today! ✓',
    allDoneSub: 'Your supervisor has been notified.',

    pickupsCount: (n) => `${n} pickups`,
    estimatedLabel: 'estimated',

    pendingLabel: 'PENDING',
    doneLabel: 'DONE',

    estPrefix: 'Est:',
    navigateCta: 'Navigate',
    logPickupCta: 'Log Pickup',

    // Bottom sheet
    logPickupSheetTitle: (binId) => `Log Pickup — ${binId}`,
    stepGps: '1. GPS Location',
    stepMaterial: '2. Confirm Material',
    stepWeight: '3. Weight estimate',
    stepPhoto: '4. Photo (Optional)',

    gpsFetching: 'Fetching location...',
    gpsFallbackLabel: '📍',

    tapToAddPhotoOptional: 'Tap to add photo (optional)',
    photoCaptured: '✓ Photo captured',

    logPickupSubmit: 'LOG PICKUP ✓',

    // Toast
    pickupLoggedToast: (batchId) => `✓ Pickup logged · Batch ${batchId} created`,

    // Scan page
    logCollectionTitle: 'Log Collection',
    gpsLocationLabel: 'GPS Location',
    confirmMaterialLabel: 'Confirm Material',
    weightEstimateLabel: 'Weight Estimate',
    photoOptionalLabel: 'Photo (Optional)',
    tapToAddPhoto: 'Tap to add photo',
    photoOptionalCaptured: '✓ Photo captured',
    photoOptionalHint: 'Tap to add photo',
    collectionLoggedTitle: 'Collection Logged',
    recordedFrom: (weightRange, material, binId) => `${weightRange} of ${material} recorded from ${binId}.`,
    backToTasks: 'Back to Tasks',

    batchPendingLabel: 'Batch (pending)',
    workerLabel: 'Worker',
    timeLabel: 'Time',
    channelLabel: 'Channel',
    materialLabel: 'Material',
    weightLabel: 'Weight',

    // Weight range display (keep stored value in English, translate label only)
    weightUnder50Label: 'Under 50 kg',
    weight50To200Label: '50–200 kg',
    weightOver200Label: 'Over 200 kg',

    // Demo identity / places (values stay English elsewhere; these are display-only)
    demoWorkerName: 'Arvind Singh',
    locationAndheriEast: 'Andheri East',
    locationJogeshwari: 'Jogeshwari',
    locationGoregaon: 'Goregaon',
    addressBIN042: 'Near Chakala Metro, Bin #42',
    addressBIN017: 'SV Road, Near Station West',
    addressBIN091: 'Aarey Colony Gate, West',
  },

  hi: {
    languageName: 'हिंदी',
    traceabilityLabel: 'ट्रेसबिलिटी',
    liveLabel: 'लाइव',
    anomalyAlertsTitle: 'असामान्यता अलर्ट्स',
    noOpenAnomalies: 'कोई खुली असामान्यता नहीं',
    notificationsPanelTitle: 'सूचनाएँ',
    noNotifications: 'कोई सूचना नहीं',
    notificationsUnread: (n) => `${n} नई`,
    markAllNotificationsReadLabel: 'सभी पढ़ा हुआ',
    resetNotificationsReadLabel: 'सभी अपढ़ा',
    markAsReadLabel: 'पढ़ा हुआ मार्क करें',
    profileModalTitle: 'मेरा प्रोफ़ाइल',
    profileRoleLabel: 'भूमिका',
    profileEmailLabel: 'ईमेल',
    profileWorkerIdLabel: 'वर्कर ID',
    profileCloseLabel: 'बंद करें',
    profileDetailsHeading: 'खाता विवरण',
    myProfileLabel: 'मेरा प्रोफ़ाइल',
    myTasksTitle: 'मेरे कार्य',
    scanTitle: 'कलेक्शन पॉइंट स्कैन करें',
    tasksTabLabelShort: 'कार्य',
    scanTabLabelShort: 'स्कैन',
    tasksTabLabelLong: 'मेरे कार्य',
    scanTabLabelLong: 'स्कैन बिन',

    tasksScreenHelp:
      'मेरे कार्य आज की आपकी निर्धारित मार्ग सूची है—हर स्टॉप के लिए नेविगेट और पिकअप लॉग करें। स्कैन बिन तब उपयोग करें जब आप किसी ऐसे बिन पर हों जो सूची में न हो (जैसे QR स्कैन के बाद)।',
    scanScreenHelp:
      'आप इस बिन ID के लिए कलेक्शन लॉग कर रहे हैं। आज के सुपरवाइज़र द्वारा निर्धारित स्टॉप्स के लिए मेरे कार्य खोलें ताकि पिकअप आपके मार्ग से जुड़े रहें।',
    tasksSectionOneLiner: 'मेरे कार्य में आज के निर्धारित पिकअप दिखते हैं, जहां से आप नेविगेट और लॉग कर सकते हैं।',
    scanSectionOneLiner: 'स्कैन बिन से एक खास बिन का पिकअप जल्दी लॉग करें, आमतौर पर QR स्कैन के बाद।',
    tasksNavTooltip: 'आज के निर्धारित पिकअप (आपकी मार्ग सूची)',
    scanNavTooltip: 'एक बिन के लिए त्वरित लॉग / QR के बाद',

    workerRoleBadgeLabel: 'फ़ील्ड वर्कर',
    signOutLabel: 'साइन आउट',
    expandSidebarLabel: 'साइडबार खोलें',
    collapseSidebarLabel: 'साइडबार बंद करें',
    collapseLabel: 'बंद करें',
    lightModeLabel: 'लाइट मोड',
    darkModeLabel: 'डार्क मोड',

    goodMorning: (name) => `सुप्रभात, ${name} 👋`,
    dateLine: 'बुधवार, 25 मार्च 2026',
    workerZoneBadge: 'फ़ील्ड वर्कर · अंधेरी ज़ोन',

    todayTasks: (n) => `आज के कार्य · ${n} बाकी`,

    allDoneTitle: 'आज के लिए सभी पिकअप लॉग हो गए हैं! ✓',
    allDoneSub: 'आपके सुपरवाइज़र को सूचित कर दिया गया है।',

    pickupsCount: (n) => `${n} पिकअप`,
    estimatedLabel: 'अनुमानित',

    pendingLabel: 'लंबित',
    doneLabel: 'पूर्ण',

    estPrefix: 'अनुमान:',
    navigateCta: 'नेविगेट करें',
    logPickupCta: 'पिकअप लॉग करें',

    // Bottom sheet
    logPickupSheetTitle: (binId) => `पिकअप लॉग करें — ${binId}`,
    stepGps: '1. GPS स्थान',
    stepMaterial: '2. सामग्री की पुष्टि',
    stepWeight: '3. वजन अनुमान',
    stepPhoto: '4. फोटो (वैकल्पिक)',

    gpsFetching: 'लोकेशन प्राप्त हो रहा है...',
    gpsFallbackLabel: '📍',

    tapToAddPhotoOptional: 'फोटो जोड़ने के लिए टैप करें (वैकल्पिक)',
    photoCaptured: '✓ फोटो कैप्चर हुआ',

    logPickupSubmit: 'पिकअप लॉग ✓',

    // Toast
    pickupLoggedToast: (batchId) => `✓ पिकअप लॉग हो गया · बैच ${batchId} बनाया गया`,

    // Scan page
    logCollectionTitle: 'कलेक्शन लॉग करें',
    gpsLocationLabel: 'GPS स्थान',
    confirmMaterialLabel: 'सामग्री की पुष्टि',
    weightEstimateLabel: 'वजन अनुमान',
    photoOptionalLabel: 'फोटो (वैकल्पिक)',
    tapToAddPhoto: 'फोटो जोड़ने के लिए टैप करें',
    photoOptionalCaptured: '✓ फोटो कैप्चर हुआ',
    collectionLoggedTitle: 'कलेक्शन लॉग हो गया',
    recordedFrom: (weightRange, material, binId) => `${weightRange} का ${material} दर्ज ${binId} से किया गया।`,
    backToTasks: 'कार्य पर वापस',

    batchPendingLabel: 'बैच (लंबित)',
    workerLabel: 'वर्कर',
    timeLabel: 'समय',
    channelLabel: 'चैनल',
    materialLabel: 'सामग्री',
    weightLabel: 'वजन',

    // Weight range display (keep stored value in English, translate label only)
    weightUnder50Label: '50 किलो से कम',
    weight50To200Label: '50–200 किलो',
    weightOver200Label: '200 किलो से अधिक',

    demoWorkerName: 'अरविंद सिंह',
    locationAndheriEast: 'अंधेरी पूर्व',
    locationJogeshwari: 'जोगेश्वरी',
    locationGoregaon: 'गोरेगांव',
    addressBIN042: 'चाकला मेट्रो के पास, बिन #42',
    addressBIN017: 'एस.वी. रोड, स्टेशन वेस्ट के पास',
    addressBIN091: 'आरे कॉलनी गेट, पश्चिम',
  },

  mr: {
    languageName: 'मराठी',
    traceabilityLabel: 'ट्रेसिबिलिटी',
    liveLabel: 'लाईव्ह',
    anomalyAlertsTitle: 'असामान्यता अलर्ट्स',
    noOpenAnomalies: 'कोणतेही उघडे असामान्य नाही',
    notificationsPanelTitle: 'सूचना',
    noNotifications: 'सूचना नाहीत',
    notificationsUnread: (n) => `${n} नवीन`,
    markAllNotificationsReadLabel: 'सर्व वाचले',
    resetNotificationsReadLabel: 'सर्व न वाचलेले',
    markAsReadLabel: 'वाचले म्हणून चिन्हांकित करा',
    profileModalTitle: 'माझे प्रोफाइल',
    profileRoleLabel: 'भूमिका',
    profileEmailLabel: 'ईमेल',
    profileWorkerIdLabel: 'वर्कर ID',
    profileCloseLabel: 'बंद करा',
    profileDetailsHeading: 'खाते तपशील',
    myProfileLabel: 'माझे प्रोफाइल',
    myTasksTitle: 'माझी कामे',
    scanTitle: 'कलेक्शन पॉइंट स्कॅन करा',
    tasksTabLabelShort: 'कामे',
    scanTabLabelShort: 'स्कॅन',
    tasksTabLabelLong: 'माझी कामे',
    scanTabLabelLong: 'स्कॅन बिन',

    tasksScreenHelp:
      'माझी कामे म्हणजे आजची तुमची नियोजित मार्ग यादी—प्रत्येक थांब्यासाठी नेव्हिगेट आणि पिकअप लॉग करा. स्कॅन बिन तेव्हा वापरा जेव्हा तुम्ही अशा बिनवर असाल जी यादीत नसेल (उदा. QR स्कॅन नंतर).',
    scanScreenHelp:
      'तुम्ही या बिन ID साठी कलेक्शन लॉग करत आहात. आज सुपरवायझरने दिलेल्या थांब्यांसाठी माझी कामे वापरा जेणेकरून पिकअप्स तुमच्या मार्गाशी जोडले राहतील.',
    tasksSectionOneLiner: 'माझी कामे आजचे नियुक्त पिकअप दाखवते आणि प्रत्येक थांबा नेव्हिगेट व लॉग करता येतो.',
    scanSectionOneLiner: 'स्कॅन बिनने एक विशिष्ट बिन पिकअप पटकन लॉग करा, बहुतेकदा QR स्कॅननंतर.',
    tasksNavTooltip: 'आजचे नियोजित पिकअप्स (मार्ग यादी)',
    scanNavTooltip: 'एका बिनसाठी झटपट लॉग / QR नंतर',

    workerRoleBadgeLabel: 'फील्ड वर्कर',
    signOutLabel: 'साइन आउट',
    expandSidebarLabel: 'साइडबार उघडा',
    collapseSidebarLabel: 'साइडबार बंद करा',
    collapseLabel: 'बंद करा',
    lightModeLabel: 'लाइट मोड',
    darkModeLabel: 'डार्क मोड',

    goodMorning: (name) => `शुभ सकाळ, ${name} 👋`,
    dateLine: 'बुधवार, 25 मार्च 2026',
    workerZoneBadge: 'फील्ड वर्कर · अंधेरी झोन',

    todayTasks: (n) => `आजची कामे · ${n} बाकी`,

    allDoneTitle: 'आजसाठी सर्व पिकअप्स लॉग झाले आहेत! ✓',
    allDoneSub: 'तुमच्या सुपरवायझरला सूचना देण्यात आली आहे.',

    pickupsCount: (n) => `${n} पिकअप्स`,
    estimatedLabel: 'अंदाजित',

    pendingLabel: 'प्रलंबित',
    doneLabel: 'पूर्ण',

    estPrefix: 'अंदाज:',
    navigateCta: 'नेव्हिगेट करा',
    logPickupCta: 'पिकअप लॉग करा',

    // Bottom sheet
    logPickupSheetTitle: (binId) => `पिकअप लॉग करा — ${binId}`,
    stepGps: '1. GPS स्थान',
    stepMaterial: '2. सामग्रीची पुष्टी करा',
    stepWeight: '3. वजन अंदाज',
    stepPhoto: '4. फोटो (ऐच्छिक)',

    gpsFetching: 'लोकेशन मिळत आहे...',
    gpsFallbackLabel: '📍',

    tapToAddPhotoOptional: 'फोटो जोडण्यासाठी टॅप करा (ऐच्छिक)',
    photoCaptured: '✓ फोटो कॅप्चर झाले',

    logPickupSubmit: 'पिकअप लॉग ✓',

    // Toast
    pickupLoggedToast: (batchId) => `✓ पिकअप लॉग झाला · बॅच ${batchId} तयार झाला`,

    // Scan page
    logCollectionTitle: 'कलेक्शन लॉग करा',
    gpsLocationLabel: 'GPS स्थान',
    confirmMaterialLabel: 'सामग्रीची पुष्टी',
    weightEstimateLabel: 'वजन अंदाज',
    photoOptionalLabel: 'फोटो (ऐच्छिक)',
    tapToAddPhoto: 'फोटो जोडण्यासाठी टॅप करा',
    photoOptionalCaptured: '✓ फोटो कॅप्चर झाले',
    collectionLoggedTitle: 'कलेक्शन लॉग झाले',
    recordedFrom: (weightRange, material, binId) => `${weightRange} मधील ${material} ${binId} येथून नोंदवले.`,
    backToTasks: 'माझ्या कामांवर परत',

    batchPendingLabel: 'बॅच (प्रलंबित)',
    workerLabel: 'वर्कर',
    timeLabel: 'वेळ',
    channelLabel: 'चॅनेल',
    materialLabel: 'सामग्री',
    weightLabel: 'वजन',

    // Weight range display (keep stored value in English, translate label only)
    weightUnder50Label: '५० किलोपेक्षा कमी',
    weight50To200Label: '५०–२०० किलो',
    weightOver200Label: '२०० किलोपेक्षा जास्त',

    demoWorkerName: 'अरविंद सिंह',
    locationAndheriEast: 'अंधेरी पूर्व',
    locationJogeshwari: 'जोगेश्वरी',
    locationGoregaon: 'गोरेगाव',
    addressBIN042: 'चाकला मेट्रो जवळ, बिन #42',
    addressBIN017: 'एस.व्ही. रोड, स्टेशन (पश्चिम) जवळ',
    addressBIN091: 'आरे कॉलनी गेट, पश्चिम',
  },
}

