(function (root) {
  const WAT = (root.WAT = root.WAT || {});

  function isLocalHost(hostname) {
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
  }

  function validateEndpointUrl(value, options = {}) {
    const { allowLocalHttp = false } = options;
    let url;
    try {
      url = new URL(String(value || "").trim());
    } catch {
      throw new Error("Invalid endpoint URL.");
    }
    const protocolOk = url.protocol === "https:" || (allowLocalHttp && url.protocol === "http:" && isLocalHost(url.hostname));
    const hasQueryCred = [...url.searchParams.keys()].some(key => /(?:token|secret|password|api[_-]?key)/i.test(key));
    if (!protocolOk || url.username || url.password || hasQueryCred || url.hash) {
      throw new Error(
        allowLocalHttp
          ? "Use an HTTPS URL (or http://localhost for local models) without embedded credentials."
          : "Use an HTTPS URL and place credentials in the token field."
      );
    }
    return url;
  }

  function normalizePhone(value) {
    const cleaned = String(value || "")
      .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "")
      .trim()
      .replace(/^00/, "+")
      .replace(/[\s().\-\u2010-\u2015\u2212]/g, "");
    return /^\+[1-9]\d{6,14}$/.test(cleaned) ? cleaned : "";
  }

  // E.164 calling code -> [English name, Simplified Chinese name]
  // Ordered by longest-prefix match at runtime.
  const COUNTRY_CALLING_CODES = {
    "1": ["United States / Canada", "美国 / 加拿大"],
    "7": ["Russia / Kazakhstan", "俄罗斯 / 哈萨克斯坦"],
    "20": ["Egypt", "埃及"],
    "27": ["South Africa", "南非"],
    "30": ["Greece", "希腊"],
    "31": ["Netherlands", "荷兰"],
    "32": ["Belgium", "比利时"],
    "33": ["France", "法国"],
    "34": ["Spain", "西班牙"],
    "36": ["Hungary", "匈牙利"],
    "39": ["Italy", "意大利"],
    "40": ["Romania", "罗马尼亚"],
    "41": ["Switzerland", "瑞士"],
    "43": ["Austria", "奥地利"],
    "44": ["United Kingdom", "英国"],
    "45": ["Denmark", "丹麦"],
    "46": ["Sweden", "瑞典"],
    "47": ["Norway", "挪威"],
    "48": ["Poland", "波兰"],
    "49": ["Germany", "德国"],
    "51": ["Peru", "秘鲁"],
    "52": ["Mexico", "墨西哥"],
    "53": ["Cuba", "古巴"],
    "54": ["Argentina", "阿根廷"],
    "55": ["Brazil", "巴西"],
    "56": ["Chile", "智利"],
    "57": ["Colombia", "哥伦比亚"],
    "58": ["Venezuela", "委内瑞拉"],
    "60": ["Malaysia", "马来西亚"],
    "61": ["Australia", "澳大利亚"],
    "62": ["Indonesia", "印度尼西亚"],
    "63": ["Philippines", "菲律宾"],
    "64": ["New Zealand", "新西兰"],
    "65": ["Singapore", "新加坡"],
    "66": ["Thailand", "泰国"],
    "81": ["Japan", "日本"],
    "82": ["South Korea", "韩国"],
    "84": ["Vietnam", "越南"],
    "86": ["China", "中国"],
    "90": ["Turkey", "土耳其"],
    "91": ["India", "印度"],
    "92": ["Pakistan", "巴基斯坦"],
    "93": ["Afghanistan", "阿富汗"],
    "94": ["Sri Lanka", "斯里兰卡"],
    "95": ["Myanmar", "缅甸"],
    "98": ["Iran", "伊朗"],
    "212": ["Morocco", "摩洛哥"],
    "213": ["Algeria", "阿尔及利亚"],
    "216": ["Tunisia", "突尼斯"],
    "218": ["Libya", "利比亚"],
    "220": ["Gambia", "冈比亚"],
    "221": ["Senegal", "塞内加尔"],
    "225": ["Côte d'Ivoire", "科特迪瓦"],
    "226": ["Burkina Faso", "布基纳法索"],
    "233": ["Ghana", "加纳"],
    "234": ["Nigeria", "尼日利亚"],
    "237": ["Cameroon", "喀麦隆"],
    "244": ["Angola", "安哥拉"],
    "249": ["Sudan", "苏丹"],
    "251": ["Ethiopia", "埃塞俄比亚"],
    "254": ["Kenya", "肯尼亚"],
    "255": ["Tanzania", "坦桑尼亚"],
    "256": ["Uganda", "乌干达"],
    "260": ["Zambia", "赞比亚"],
    "263": ["Zimbabwe", "津巴布韦"],
    "351": ["Portugal", "葡萄牙"],
    "352": ["Luxembourg", "卢森堡"],
    "353": ["Ireland", "爱尔兰"],
    "354": ["Iceland", "冰岛"],
    "355": ["Albania", "阿尔巴尼亚"],
    "358": ["Finland", "芬兰"],
    "359": ["Bulgaria", "保加利亚"],
    "370": ["Lithuania", "立陶宛"],
    "371": ["Latvia", "拉脱维亚"],
    "372": ["Estonia", "爱沙尼亚"],
    "375": ["Belarus", "白俄罗斯"],
    "380": ["Ukraine", "乌克兰"],
    "381": ["Serbia", "塞尔维亚"],
    "385": ["Croatia", "克罗地亚"],
    "386": ["Slovenia", "斯洛文尼亚"],
    "420": ["Czechia", "捷克"],
    "421": ["Slovakia", "斯洛伐克"],
    "502": ["Guatemala", "危地马拉"],
    "503": ["El Salvador", "萨尔瓦多"],
    "504": ["Honduras", "洪都拉斯"],
    "505": ["Nicaragua", "尼加拉瓜"],
    "506": ["Costa Rica", "哥斯达黎加"],
    "507": ["Panama", "巴拿马"],
    "591": ["Bolivia", "玻利维亚"],
    "593": ["Ecuador", "厄瓜多尔"],
    "595": ["Paraguay", "巴拉圭"],
    "598": ["Uruguay", "乌拉圭"],
    "852": ["Hong Kong", "中国香港"],
    "853": ["Macau", "中国澳门"],
    "855": ["Cambodia", "柬埔寨"],
    "856": ["Laos", "老挝"],
    "880": ["Bangladesh", "孟加拉国"],
    "886": ["Taiwan", "中国台湾"],
    "960": ["Maldives", "马尔代夫"],
    "961": ["Lebanon", "黎巴嫩"],
    "962": ["Jordan", "约旦"],
    "963": ["Syria", "叙利亚"],
    "964": ["Iraq", "伊拉克"],
    "965": ["Kuwait", "科威特"],
    "966": ["Saudi Arabia", "沙特阿拉伯"],
    "967": ["Yemen", "也门"],
    "968": ["Oman", "阿曼"],
    "970": ["Palestine", "巴勒斯坦"],
    "971": ["United Arab Emirates", "阿联酋"],
    "972": ["Israel", "以色列"],
    "973": ["Bahrain", "巴林"],
    "974": ["Qatar", "卡塔尔"],
    "976": ["Mongolia", "蒙古"],
    "977": ["Nepal", "尼泊尔"],
    "992": ["Tajikistan", "塔吉克斯坦"],
    "993": ["Turkmenistan", "土库曼斯坦"],
    "994": ["Azerbaijan", "阿塞拜疆"],
    "995": ["Georgia", "格鲁吉亚"],
    "996": ["Kyrgyzstan", "吉尔吉斯斯坦"],
    "998": ["Uzbekistan", "乌兹别克斯坦"]
  };

  function countryFromPhone(phone, locale) {
    const normalized = normalizePhone(phone);
    if (!normalized) return "";
    const digits = normalized.slice(1);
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
    for (const len of [3, 2, 1]) {
      const prefix = digits.slice(0, len);
      const entry = COUNTRY_CALLING_CODES[prefix];
      if (entry) return useZh ? entry[1] : entry[0];
    }
    return "";
  }

  function extractInquiryFields(text) {
    const input = String(text || "");
    const email = input.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0]?.slice(0, 254) || "";
    const company = input.match(
      /^(?:company(?:\s*name)?|organization|org|empresa|soci[eé]t[eé]|firma|公司(?:名称)?|企业(?:名称)?|会社名?)\s*[:：]\s*([^\n]+)/im
    )?.[1]?.trim().slice(0, 200) || "";
    const country = input.match(
      /^(?:country(?:\s*\/\s*region)?|region|location|pa[ií]s|pays|land|国家(?:或地区)?|地区|国別?)\s*[:：]\s*([^\n]+)/im
    )?.[1]?.trim().slice(0, 100) || "";
    return { email, company, country };
  }

  function compareVersions(a, b) {
    const parse = v =>
      String(v || "")
        .replace(/^v/i, "")
        .split(".")
        .map(n => parseInt(n, 10) || 0);
    const pa = parse(a);
    const pb = parse(b);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
      const diff = (pa[i] || 0) - (pb[i] || 0);
      if (diff !== 0) return diff > 0 ? 1 : -1;
    }
    return 0;
  }

  WAT.utils = {
    isLocalHost,
    validateEndpointUrl,
    normalizePhone,
    countryFromPhone,
    COUNTRY_CALLING_CODES,
    extractInquiryFields,
    compareVersions
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = WAT.utils;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
