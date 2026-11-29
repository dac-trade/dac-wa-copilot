(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  // Country name (EN/ZH) or calling code -> { tz: IANA timezone, zh: Chinese label, en: English label }
  const COUNTRY_TIMEZONES = [
    { keys: ["china", "中国", "cn", "+86"], tz: "Asia/Shanghai", zh: "中国", en: "China" },
    { keys: ["hong kong", "中国香港", "香港", "+852"], tz: "Asia/Hong_Kong", zh: "中国香港", en: "Hong Kong" },
    { keys: ["taiwan", "中国台湾", "台湾", "+886"], tz: "Asia/Taipei", zh: "中国台湾", en: "Taiwan" },
    { keys: ["macau", "中国澳门", "澳门", "+853"], tz: "Asia/Macau", zh: "中国澳门", en: "Macau" },
    { keys: ["united states", "usa", "us", "美国", "美国 / 加拿大", "united states / canada", "+1"], tz: "America/New_York", zh: "美东", en: "US East" },
    { keys: ["canada", "加拿大"], tz: "America/Toronto", zh: "加拿大", en: "Canada" },
    { keys: ["united kingdom", "uk", "britain", "england", "英国", "+44"], tz: "Europe/London", zh: "英国", en: "UK" },
    { keys: ["germany", "deutschland", "德国", "+49"], tz: "Europe/Berlin", zh: "德国", en: "Germany" },
    { keys: ["france", "法国", "+33"], tz: "Europe/Paris", zh: "法国", en: "France" },
    { keys: ["spain", "españa", "西班牙", "+34"], tz: "Europe/Madrid", zh: "西班牙", en: "Spain" },
    { keys: ["italy", "italia", "意大利", "+39"], tz: "Europe/Rome", zh: "意大利", en: "Italy" },
    { keys: ["netherlands", "holland", "荷兰", "+31"], tz: "Europe/Amsterdam", zh: "荷兰", en: "Netherlands" },
    { keys: ["belgium", "比利时", "+32"], tz: "Europe/Brussels", zh: "比利时", en: "Belgium" },
    { keys: ["switzerland", "瑞士", "+41"], tz: "Europe/Zurich", zh: "瑞士", en: "Switzerland" },
    { keys: ["austria", "奥地利", "+43"], tz: "Europe/Vienna", zh: "奥地利", en: "Austria" },
    { keys: ["poland", "波兰", "+48"], tz: "Europe/Warsaw", zh: "波兰", en: "Poland" },
    { keys: ["portugal", "葡萄牙", "+351"], tz: "Europe/Lisbon", zh: "葡萄牙", en: "Portugal" },
    { keys: ["sweden", "瑞典", "+46"], tz: "Europe/Stockholm", zh: "瑞典", en: "Sweden" },
    { keys: ["norway", "挪威", "+47"], tz: "Europe/Oslo", zh: "挪威", en: "Norway" },
    { keys: ["denmark", "丹麦", "+45"], tz: "Europe/Copenhagen", zh: "丹麦", en: "Denmark" },
    { keys: ["finland", "芬兰", "+358"], tz: "Europe/Helsinki", zh: "芬兰", en: "Finland" },
    { keys: ["ireland", "爱尔兰", "+353"], tz: "Europe/Dublin", zh: "爱尔兰", en: "Ireland" },
    { keys: ["greece", "希腊", "+30"], tz: "Europe/Athens", zh: "希腊", en: "Greece" },
    { keys: ["czechia", "czech", "捷克", "+420"], tz: "Europe/Prague", zh: "捷克", en: "Czechia" },
    { keys: ["hungary", "匈牙利", "+36"], tz: "Europe/Budapest", zh: "匈牙利", en: "Hungary" },
    { keys: ["romania", "罗马尼亚", "+40"], tz: "Europe/Bucharest", zh: "罗马尼亚", en: "Romania" },
    { keys: ["ukraine", "乌克兰", "+380"], tz: "Europe/Kyiv", zh: "乌克兰", en: "Ukraine" },
    { keys: ["russia", "俄罗斯", "俄罗斯 / 哈萨克斯坦", "russia / kazakhstan", "+7"], tz: "Europe/Moscow", zh: "莫斯科", en: "Moscow" },
    { keys: ["turkey", "türkiye", "土耳其", "+90"], tz: "Europe/Istanbul", zh: "土耳其", en: "Turkey" },
    { keys: ["united arab emirates", "uae", "dubai", "阿联酋", "迪拜", "+971"], tz: "Asia/Dubai", zh: "阿联酋", en: "UAE" },
    { keys: ["saudi arabia", "saudi", "沙特", "沙特阿拉伯", "+966"], tz: "Asia/Riyadh", zh: "沙特", en: "Saudi Arabia" },
    { keys: ["qatar", "卡塔尔", "+974"], tz: "Asia/Qatar", zh: "卡塔尔", en: "Qatar" },
    { keys: ["kuwait", "科威特", "+965"], tz: "Asia/Kuwait", zh: "科威特", en: "Kuwait" },
    { keys: ["oman", "阿曼", "+968"], tz: "Asia/Muscat", zh: "阿曼", en: "Oman" },
    { keys: ["bahrain", "巴林", "+973"], tz: "Asia/Bahrain", zh: "巴林", en: "Bahrain" },
    { keys: ["israel", "以色列", "+972"], tz: "Asia/Jerusalem", zh: "以色列", en: "Israel" },
    { keys: ["jordan", "约旦", "+962"], tz: "Asia/Amman", zh: "约旦", en: "Jordan" },
    { keys: ["iraq", "伊拉克", "+964"], tz: "Asia/Baghdad", zh: "伊拉克", en: "Iraq" },
    { keys: ["iran", "伊朗", "+98"], tz: "Asia/Tehran", zh: "伊朗", en: "Iran" },
    { keys: ["egypt", "埃及", "+20"], tz: "Africa/Cairo", zh: "埃及", en: "Egypt" },
    { keys: ["morocco", "摩洛哥", "+212"], tz: "Africa/Casablanca", zh: "摩洛哥", en: "Morocco" },
    { keys: ["south africa", "南非", "+27"], tz: "Africa/Johannesburg", zh: "南非", en: "South Africa" },
    { keys: ["nigeria", "尼日利亚", "+234"], tz: "Africa/Lagos", zh: "尼日利亚", en: "Nigeria" },
    { keys: ["kenya", "肯尼亚", "+254"], tz: "Africa/Nairobi", zh: "肯尼亚", en: "Kenya" },
    { keys: ["ghana", "加纳", "+233"], tz: "Africa/Accra", zh: "加纳", en: "Ghana" },
    { keys: ["japan", "日本", "+81"], tz: "Asia/Tokyo", zh: "日本", en: "Japan" },
    { keys: ["south korea", "korea", "韩国", "+82"], tz: "Asia/Seoul", zh: "韩国", en: "South Korea" },
    { keys: ["singapore", "新加坡", "+65"], tz: "Asia/Singapore", zh: "新加坡", en: "Singapore" },
    { keys: ["malaysia", "马来西亚", "+60"], tz: "Asia/Kuala_Lumpur", zh: "马来西亚", en: "Malaysia" },
    { keys: ["thailand", "泰国", "+66"], tz: "Asia/Bangkok", zh: "泰国", en: "Thailand" },
    { keys: ["vietnam", "越南", "+84"], tz: "Asia/Ho_Chi_Minh", zh: "越南", en: "Vietnam" },
    { keys: ["indonesia", "印度尼西亚", "印尼", "+62"], tz: "Asia/Jakarta", zh: "印尼", en: "Indonesia" },
    { keys: ["philippines", "菲律宾", "+63"], tz: "Asia/Manila", zh: "菲律宾", en: "Philippines" },
    { keys: ["india", "印度", "+91"], tz: "Asia/Kolkata", zh: "印度", en: "India" },
    { keys: ["pakistan", "巴基斯坦", "+92"], tz: "Asia/Karachi", zh: "巴基斯坦", en: "Pakistan" },
    { keys: ["bangladesh", "孟加拉国", "+880"], tz: "Asia/Dhaka", zh: "孟加拉", en: "Bangladesh" },
    { keys: ["sri lanka", "斯里兰卡", "+94"], tz: "Asia/Colombo", zh: "斯里兰卡", en: "Sri Lanka" },
    { keys: ["australia", "澳大利亚", "澳洲", "+61"], tz: "Australia/Sydney", zh: "澳大利亚", en: "Australia" },
    { keys: ["new zealand", "新西兰", "+64"], tz: "Pacific/Auckland", zh: "新西兰", en: "New Zealand" },
    { keys: ["mexico", "méxico", "墨西哥", "+52"], tz: "America/Mexico_City", zh: "墨西哥", en: "Mexico" },
    { keys: ["brazil", "brasil", "巴西", "+55"], tz: "America/Sao_Paulo", zh: "巴西", en: "Brazil" },
    { keys: ["argentina", "阿根廷", "+54"], tz: "America/Argentina/Buenos_Aires", zh: "阿根廷", en: "Argentina" },
    { keys: ["chile", "智利", "+56"], tz: "America/Santiago", zh: "智利", en: "Chile" },
    { keys: ["colombia", "哥伦比亚", "+57"], tz: "America/Bogota", zh: "哥伦比亚", en: "Colombia" },
    { keys: ["peru", "秘鲁", "+51"], tz: "America/Lima", zh: "秘鲁", en: "Peru" },
    { keys: ["ecuador", "厄瓜多尔", "+593"], tz: "America/Guayaquil", zh: "厄瓜多尔", en: "Ecuador" },
    { keys: ["panama", "巴拿马", "+507"], tz: "America/Panama", zh: "巴拿马", en: "Panama" },
    { keys: ["kazakhstan", "哈萨克斯坦"], tz: "Asia/Almaty", zh: "哈萨克斯坦", en: "Kazakhstan" },
    { keys: ["uzbekistan", "乌兹别克斯坦", "+998"], tz: "Asia/Tashkent", zh: "乌兹别克斯坦", en: "Uzbekistan" },
    // Middle East & Central/South/SE Asia
    { keys: ["syria", "叙利亚", "+963"], tz: "Asia/Damascus", zh: "叙利亚", en: "Syria" },
    { keys: ["lebanon", "黎巴嫩", "+961"], tz: "Asia/Beirut", zh: "黎巴嫩", en: "Lebanon" },
    { keys: ["yemen", "也门", "+967"], tz: "Asia/Aden", zh: "也门", en: "Yemen" },
    { keys: ["palestine", "巴勒斯坦", "+970"], tz: "Asia/Hebron", zh: "巴勒斯坦", en: "Palestine" },
    { keys: ["afghanistan", "阿富汗", "+93"], tz: "Asia/Kabul", zh: "阿富汗", en: "Afghanistan" },
    { keys: ["myanmar", "burma", "缅甸", "+95"], tz: "Asia/Yangon", zh: "缅甸", en: "Myanmar" },
    { keys: ["cambodia", "柬埔寨", "+855"], tz: "Asia/Phnom_Penh", zh: "柬埔寨", en: "Cambodia" },
    { keys: ["laos", "老挝", "+856"], tz: "Asia/Vientiane", zh: "老挝", en: "Laos" },
    { keys: ["maldives", "马尔代夫", "+960"], tz: "Indian/Maldives", zh: "马尔代夫", en: "Maldives" },
    { keys: ["mongolia", "蒙古", "+976"], tz: "Asia/Ulaanbaatar", zh: "蒙古", en: "Mongolia" },
    { keys: ["nepal", "尼泊尔", "+977"], tz: "Asia/Kathmandu", zh: "尼泊尔", en: "Nepal" },
    { keys: ["tajikistan", "塔吉克斯坦", "+992"], tz: "Asia/Dushanbe", zh: "塔吉克斯坦", en: "Tajikistan" },
    { keys: ["turkmenistan", "土库曼斯坦", "+993"], tz: "Asia/Ashgabat", zh: "土库曼斯坦", en: "Turkmenistan" },
    { keys: ["azerbaijan", "阿塞拜疆", "+994"], tz: "Asia/Baku", zh: "阿塞拜疆", en: "Azerbaijan" },
    { keys: ["georgia", "格鲁吉亚", "+995"], tz: "Asia/Tbilisi", zh: "格鲁吉亚", en: "Georgia" },
    { keys: ["kyrgyzstan", "吉尔吉斯斯坦", "+996"], tz: "Asia/Bishkek", zh: "吉尔吉斯斯坦", en: "Kyrgyzstan" },
    { keys: ["armenia", "亚美尼亚", "+374"], tz: "Asia/Yerevan", zh: "亚美尼亚", en: "Armenia" },
    // Africa
    { keys: ["algeria", "阿尔及利亚", "+213"], tz: "Africa/Algiers", zh: "阿尔及利亚", en: "Algeria" },
    { keys: ["tunisia", "突尼斯", "+216"], tz: "Africa/Tunis", zh: "突尼斯", en: "Tunisia" },
    { keys: ["libya", "利比亚", "+218"], tz: "Africa/Tripoli", zh: "利比亚", en: "Libya" },
    { keys: ["gambia", "冈比亚", "+220"], tz: "Africa/Banjul", zh: "冈比亚", en: "Gambia" },
    { keys: ["senegal", "塞内加尔", "+221"], tz: "Africa/Dakar", zh: "塞内加尔", en: "Senegal" },
    { keys: ["mali", "马里", "+223"], tz: "Africa/Bamako", zh: "马里", en: "Mali" },
    { keys: ["côte d'ivoire", "cote d'ivoire", "ivory coast", "科特迪瓦", "+225"], tz: "Africa/Abidjan", zh: "科特迪瓦", en: "Côte d'Ivoire" },
    { keys: ["burkina faso", "布基纳法索", "+226"], tz: "Africa/Ouagadougou", zh: "布基纳法索", en: "Burkina Faso" },
    { keys: ["togo", "多哥", "+228"], tz: "Africa/Lome", zh: "多哥", en: "Togo" },
    { keys: ["benin", "贝宁", "+229"], tz: "Africa/Porto-Novo", zh: "贝宁", en: "Benin" },
    { keys: ["mauritius", "毛里求斯", "+230"], tz: "Indian/Mauritius", zh: "毛里求斯", en: "Mauritius" },
    { keys: ["cameroon", "喀麦隆", "+237"], tz: "Africa/Douala", zh: "喀麦隆", en: "Cameroon" },
    { keys: ["angola", "安哥拉", "+244"], tz: "Africa/Luanda", zh: "安哥拉", en: "Angola" },
    { keys: ["sudan", "苏丹", "+249"], tz: "Africa/Khartoum", zh: "苏丹", en: "Sudan" },
    { keys: ["rwanda", "卢旺达", "+250"], tz: "Africa/Kigali", zh: "卢旺达", en: "Rwanda" },
    { keys: ["ethiopia", "埃塞俄比亚", "+251"], tz: "Africa/Addis_Ababa", zh: "埃塞俄比亚", en: "Ethiopia" },
    { keys: ["tanzania", "坦桑尼亚", "+255"], tz: "Africa/Dar_es_Salaam", zh: "坦桑尼亚", en: "Tanzania" },
    { keys: ["uganda", "乌干达", "+256"], tz: "Africa/Kampala", zh: "乌干达", en: "Uganda" },
    { keys: ["mozambique", "莫桑比克", "+258"], tz: "Africa/Maputo", zh: "莫桑比克", en: "Mozambique" },
    { keys: ["zambia", "赞比亚", "+260"], tz: "Africa/Lusaka", zh: "赞比亚", en: "Zambia" },
    { keys: ["zimbabwe", "津巴布韦", "+263"], tz: "Africa/Harare", zh: "津巴布韦", en: "Zimbabwe" },
    { keys: ["namibia", "纳米比亚", "+264"], tz: "Africa/Windhoek", zh: "纳米比亚", en: "Namibia" },
    { keys: ["botswana", "博茨瓦纳", "+267"], tz: "Africa/Gaborone", zh: "博茨瓦纳", en: "Botswana" },
    // Europe
    { keys: ["luxembourg", "卢森堡", "+352"], tz: "Europe/Luxembourg", zh: "卢森堡", en: "Luxembourg" },
    { keys: ["iceland", "冰岛", "+354"], tz: "Atlantic/Reykjavik", zh: "冰岛", en: "Iceland" },
    { keys: ["albania", "阿尔巴尼亚", "+355"], tz: "Europe/Tirane", zh: "阿尔巴尼亚", en: "Albania" },
    { keys: ["bulgaria", "保加利亚", "+359"], tz: "Europe/Sofia", zh: "保加利亚", en: "Bulgaria" },
    { keys: ["lithuania", "立陶宛", "+370"], tz: "Europe/Vilnius", zh: "立陶宛", en: "Lithuania" },
    { keys: ["latvia", "拉脱维亚", "+371"], tz: "Europe/Riga", zh: "拉脱维亚", en: "Latvia" },
    { keys: ["estonia", "爱沙尼亚", "+372"], tz: "Europe/Tallinn", zh: "爱沙尼亚", en: "Estonia" },
    { keys: ["moldova", "摩尔多瓦", "+373"], tz: "Europe/Chisinau", zh: "摩尔多瓦", en: "Moldova" },
    { keys: ["belarus", "白俄罗斯", "+375"], tz: "Europe/Minsk", zh: "白俄罗斯", en: "Belarus" },
    { keys: ["serbia", "塞尔维亚", "+381"], tz: "Europe/Belgrade", zh: "塞尔维亚", en: "Serbia" },
    { keys: ["croatia", "克罗地亚", "+385"], tz: "Europe/Zagreb", zh: "克罗地亚", en: "Croatia" },
    { keys: ["slovenia", "斯洛文尼亚", "+386"], tz: "Europe/Ljubljana", zh: "斯洛文尼亚", en: "Slovenia" },
    { keys: ["slovakia", "斯洛伐克", "+421"], tz: "Europe/Bratislava", zh: "斯洛伐克", en: "Slovakia" },
    // Latin America
    { keys: ["cuba", "古巴", "+53"], tz: "America/Havana", zh: "古巴", en: "Cuba" },
    { keys: ["venezuela", "委内瑞拉", "+58"], tz: "America/Caracas", zh: "委内瑞拉", en: "Venezuela" },
    { keys: ["guatemala", "危地马拉", "+502"], tz: "America/Guatemala", zh: "危地马拉", en: "Guatemala" },
    { keys: ["el salvador", "萨尔瓦多", "+503"], tz: "America/El_Salvador", zh: "萨尔瓦多", en: "El Salvador" },
    { keys: ["honduras", "洪都拉斯", "+504"], tz: "America/Tegucigalpa", zh: "洪都拉斯", en: "Honduras" },
    { keys: ["nicaragua", "尼加拉瓜", "+505"], tz: "America/Managua", zh: "尼加拉瓜", en: "Nicaragua" },
    { keys: ["costa rica", "哥斯达黎加", "+506"], tz: "America/Costa_Rica", zh: "哥斯达黎加", en: "Costa Rica" },
    { keys: ["bolivia", "玻利维亚", "+591"], tz: "America/La_Paz", zh: "玻利维亚", en: "Bolivia" },
    { keys: ["paraguay", "巴拉圭", "+595"], tz: "America/Asuncion", zh: "巴拉圭", en: "Paraguay" },
    { keys: ["uruguay", "乌拉圭", "+598"], tz: "America/Montevideo", zh: "乌拉圭", en: "Uruguay" }
  ];

  const LOOKUP = new Map();
  for (const item of COUNTRY_TIMEZONES) {
    for (const key of item.keys) {
      LOOKUP.set(key.toLowerCase(), item);
    }
  }

  function resolveTimezone({ country, phone } = {}) {
    const rawCountry = String(country || "").trim().toLowerCase();
    if (rawCountry) {
      if (LOOKUP.has(rawCountry)) return LOOKUP.get(rawCountry);
      for (const [key, item] of LOOKUP.entries()) {
        if (!key.startsWith("+") && key.length >= 2 && rawCountry.includes(key)) {
          return item;
        }
      }
    }
    const normalized = WAT.utils?.normalizePhone ? WAT.utils.normalizePhone(phone) : "";
    if (normalized) {
      const digits = normalized.slice(1);
      for (const len of [3, 2, 1]) {
        const prefix = "+" + digits.slice(0, len);
        if (LOOKUP.has(prefix)) return LOOKUP.get(prefix);
      }
    }
    return null;
  }

  function getLocalTimeInfo({ country, phone, now = new Date(), locale } = {}) {
    const entry = resolveTimezone({ country, phone });
    if (!entry) return null;

    let uiLang = "";
    if (typeof locale === "string") {
      uiLang = locale;
    } else {
      try {
        uiLang = (typeof chrome !== "undefined" && chrome.i18n?.getUILanguage?.()) || "";
      } catch {}
      if (!uiLang && typeof navigator !== "undefined") {
        uiLang = navigator.language || "";
      }
    }
    const useZh = uiLang.toLowerCase().startsWith("zh");

    let timeText = "";
    let hour = 12;
    try {
      const fmt = new Intl.DateTimeFormat("en-GB", {
        timeZone: entry.tz,
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      });
      const parts = fmt.formatToParts(now);
      const h = parts.find(p => p.type === "hour")?.value || "00";
      const m = parts.find(p => p.type === "minute")?.value || "00";
      hour = parseInt(h, 10) % 24;
      timeText = `${String(hour).padStart(2, "0")}:${m}`;
    } catch {
      return null;
    }

    let status = "working"; // "working" | "offpeak" | "night"
    let statusLabel = useZh ? "工作时段" : "Business hrs";
    if (hour >= 22 || hour < 7) {
      status = "night";
      statusLabel = useZh ? "深夜勿扰" : "Night";
    } else if (hour < 9 || hour >= 19) {
      status = "offpeak";
      statusLabel = useZh ? "早晚时段" : "Off-hours";
    }

    return {
      tz: entry.tz,
      label: useZh ? entry.zh : entry.en,
      time: timeText,
      hour,
      status,
      statusLabel
    };
  }

  WAT.timezone = {
    resolveTimezone,
    getLocalTimeInfo
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = WAT.timezone;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
