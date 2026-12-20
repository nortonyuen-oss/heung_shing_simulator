// Bridges council policy actions to the news feed. Rule-based facts and headlines are always
// authoritative (see docs/council-phase1-2-design.md §13.1); AI only rewords the same facts.

function getCouncilNewsCharacterIds(policyId) {
  const metadata = COUNCIL_POLICY_METADATA[policyId];
  return metadata ? metadata.leadOfficialIds.slice(0, 2) : [];
}

function getCouncilNewsOfficialDisplayName(officialId) {
  const official = getCouncilOfficialDefinition(officialId);
  if (!official) return officialId;
  return typeof getCouncilOfficialDisplayName === 'function'
    ? getCouncilOfficialDisplayName(official)
    : (getCouncilPlayerMayorName(official) || t(official.nameKey));
}

function buildCouncilPolicyNewsEvent(policyId, action) {
  const policy = getCouncilPolicyDefinition(policyId);
  if (!policy) return null;
  const characterIds = getCouncilNewsCharacterIds(policyId);
  const quoteSpeakerId = characterIds[0] || null;
  const advisorOpinion = quoteSpeakerId ? getCouncilPolicyAdvisorOpinion(policyId, quoteSpeakerId) : null;
  const policyTitle = getCouncilPolicyDisplayTitle(policyId);
  const officialName = quoteSpeakerId ? getCouncilNewsOfficialDisplayName(quoteSpeakerId) : '';

  const facts = [t(`council.newsFact.${action === 'enact' ? 'enacted' : 'repealed'}`, { policy: policyTitle })];
  if (advisorOpinion) {
    facts.push(t(`council.newsFact.official${advisorOpinion.stance === 'support' ? 'Support' : 'Concern'}`, { official: officialName }));
  }

  const fallbackKind = advisorOpinion?.stance === 'support' ? 'support' : 'concern';
  return {
    id: `council-policy-${policyId}-${action}-${city.tick}`,
    storyKind: 'council_character',
    eventType: 'policy_news',
    year: city.year,
    month: city.month,
    tick: city.tick,
    absurdity: 0,
    characterIds,
    facts,
    quoteSpeakerId,
    gameplayOutcome: { policyId, action, cost: getCouncilPolicyEstimatedMonthlyCost(policyId) },
    fallbackHeadlineKey: quoteSpeakerId ? `council.news.${action === 'enact' ? 'enacted' : 'repealed'}.${fallbackKind}` : null,
    fallbackHeadlineParams: { official: officialName, policy: policyTitle },
    dedupeTags: [policyId, action],
  };
}

function getCouncilNewsFallbackText(event) {
  if (!event?.fallbackHeadlineKey) return '';
  return t(event.fallbackHeadlineKey, event.fallbackHeadlineParams || {});
}

function buildCouncilCharacterPayload(characterIds) {
  const relevantIds = new Set(characterIds);
  return characterIds.map((id) => {
    const official = getCouncilOfficialDefinition(id);
    if (!official) return null;
    const profile = typeof getCouncilProfileDefinition === 'function' ? getCouncilProfileDefinition(id) : null;
    const relationshipContext = Object.entries(city.council?.relationships?.[id] || {})
      .filter(([otherId]) => relevantIds.has(otherId) && otherId !== id)
      .map(([otherId, strength]) => ({
        otherId,
        strength: Math.max(-2, Math.min(2, Math.round((Number(strength) || 0) / 50))),
      }));
    return {
      id: official.id,
      displayName: getCouncilNewsOfficialDisplayName(official.id),
      nickname: profile ? t(profile.nicknameKey) : '',
      role: t(`council.role.${official.role}`),
      coreBelief: t(official.coreBeliefKey),
      tone: official.tone,
      personality: profile ? profile.personalityKeys.map((key) => t(key)) : [],
      quirk: profile ? t(profile.quirkKey) : '',
      speechStyle: profile ? t(profile.speechStyleKey) : official.tone,
      signatureQuote: profile?.quoteKey ? t(profile.quoteKey) : '',
      likes: official.likes.slice(0, 4),
      dislikes: official.dislikes.slice(0, 4),
      relationshipContext,
    };
  }).filter(Boolean);
}

function buildOfficialProfileNewsEvent(officialId) {
  const official = getCouncilOfficialDefinition(officialId);
  if (!official) return null;
  const officialName = getCouncilNewsOfficialDisplayName(officialId);
  const comment = typeof getCurrentCouncilComment === 'function' ? getCurrentCouncilComment(officialId) : null;
  const profile = typeof getCouncilProfileDefinition === 'function' ? getCouncilProfileDefinition(officialId) : null;
  // Prefer the official's signature interview quote (COUNCIL_PROFILE_DEFS) so
  // the fallback headline always shows in-character flavor - previously it
  // fell back to their generic policy coreBelief even when a real quote
  // existed, which read flatter than the AI-generated version.
  const quoteText = profile?.quoteKey ? t(profile.quoteKey) : t(official.coreBeliefKey);

  const facts = [t('council.newsFact.profileIntro', { official: officialName, role: t(`council.role.${official.role}`) })];
  if (comment) {
    facts.push(t('council.newsFact.profileOpinion', { official: officialName, issue: t(`council.issue.${comment.issueId}`) }));
  }

  return {
    id: `council-profile-${officialId}-${city.tick}`,
    storyKind: 'council_character',
    eventType: 'official_profile',
    year: city.year,
    month: city.month,
    tick: city.tick,
    absurdity: 1,
    characterIds: [officialId],
    facts,
    quoteSpeakerId: officialId,
    gameplayOutcome: null,
    fallbackHeadlineKey: 'council.news.profileFallback',
    fallbackHeadlineParams: { official: officialName, quote: quoteText },
    dedupeTags: [officialId, 'profile'],
  };
}

function announceCouncilPolicyNews(policyId, action) {
  const event = buildCouncilPolicyNewsEvent(policyId, action);
  if (!event) return;

  const fallbackText = getCouncilNewsFallbackText(event);
  if (fallbackText && typeof addCityNews === 'function') addCityNews(fallbackText);

  if (typeof requestCouncilCharacterNews === 'function') {
    requestCouncilCharacterNews(event).catch((error) => console.warn('[Council News]', error));
  }
}

function buildCouncilResolutionNewsEvent(resolutionId, outcome, extra = {}) {
  const definition = getCouncilResolutionDefinition(resolutionId);
  if (!definition) return null;
  const leadIds = (definition.leadOfficialIds || []).slice(0, 2);
  const renamedIds = Object.keys(city.council?.customNames || {})
    .filter((id) => COUNCIL_OFFICIAL_IDS.includes(id) && !leadIds.includes(id));
  const fallbackIds = COUNCIL_VOTING_OFFICIAL_IDS.filter((id) => !leadIds.includes(id));
  const characterIds = [...leadIds, renamedIds[0] || fallbackIds[0]].filter(Boolean).slice(0, 3);
  const title = t(definition.titleKey);
  const facts = getResolutionCanonicalFacts(resolutionId, outcome, extra);
  return {
    id: `council-resolution-${resolutionId}-${outcome}-${city.tick}`,
    storyKind: 'council_character', eventType: 'resolution_news',
    year: city.year, month: city.month, tick: city.tick,
    absurdity: definition.absurdity || 0, characterIds, facts,
    quoteSpeakerId: characterIds[0] || null,
    gameplayOutcome: { resolutionId, outcome, ...extra },
    fallbackHeadlineKey: 'council.news.resolutionFallback',
    fallbackHeadlineParams: { resolution: title, outcome: t(`council.outcome.${outcome}`) },
    dedupeTags: [resolutionId, outcome, String(extra.showNumber || '')],
  };
}

// (newspaper.js newsIsChineseLanguage when loaded with it; the tests load this file alone)
const councilNewsIsChinese = (language) => language === 'zhHant' || language === 'zhTW';

function getResolutionNewsLanguage() {
  return typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'en';
}

function getResolutionCanonicalFacts(resolutionId, outcome, extra = {}) {
  const zh = councilNewsIsChinese(getResolutionNewsLanguage());
  const title = t(getCouncilResolutionDefinition(resolutionId)?.titleKey || '');
  // The two building projects (approval unlocks the building; they cannot fail). This airport copy
  // once sat here with the article's headline/subhead/quote and its undeclared `lead`, so the
  // airport's approval news threw instead of printing (fixed 2026-10-31).
  if (resolutionId === 'roseGardenAirportProject') {
    return zh
      ? [`${title}獲立法會通過，新機場正式解鎖，可以 $150,000 興建 12×12 機場。`, '政府將展開選址及工程準備，預計帶動旅遊、物流及高端商業。']
      : [`${title} has been approved and the new airport is unlocked: a 12x12 airport can now be built for $150,000.`, 'Site selection and engineering preparation begin, with tourism, logistics and high-end business expected to follow.'];
  }
  // 二跑 / 三跑 (airport-estate.js)
  if (resolutionId === 'airportSecondRunwayProject' || resolutionId === 'airportThirdRunwayProject') {
    const third = resolutionId === 'airportThirdRunwayProject';
    return zh
      ? [`${title}獲立法會通過，機場規劃區將向跑道外擴建，加建第${third ? '三' : '二'}條跑道。`, third ? '工程包括第二座波浪頂客運大樓同大型控制塔，下個月起分期動工。' : '工程包括三座客運大樓同新停機坪，下個月起分期動工。']
      : [`${title} has been approved: the planned airport widens beyond its runways for a ${third ? 'third' : 'second'} runway.`, third ? 'A second wave-roof terminal and the large control tower follow, built in phases from next month.' : 'Three terminals and a new apron follow, built in phases from next month.'];
  }
  if (resolutionId === 'metroRailwayFunding') {
    const grant = `$${Number(extra.grant || extra.cost || 0).toLocaleString()}`;
    return zh
      ? [`${title}獲立法會通過，市庫撥出 ${grant} 注資運輸公司，專款專用於興建地下鐵路。`, '運輸公司將用撥款起地鐵站、掘隧道同購買列車，預計紓緩路面交通，帶動車站一帶發展。']
      : [`${title} has been approved: the treasury puts ${grant} into the transport company, to be spent on the metro only.`, 'The company will use it for stations, tunnels and trains, easing the roads and lifting the districts round the stations.'];
  }
  if (resolutionId === 'lightRailFunding') {
    const grant = `$${Number(extra.grant || extra.cost || 0).toLocaleString()}`;
    return zh
      ? [`${title}獲立法會通過，市庫撥出 ${grant} 注資運輸公司，專款專用於興建輕便鐵路，輕鐵正式解禁。`, '運輸公司可以開始鋪輕鐵路軌、起輕鐵站同購買輕鐵，連接新市鎮各區，紓緩路面交通。']
      : [`${title} has been approved: the treasury puts ${grant} into the transport company for the light rail only, and the light rail is unlocked.`, 'The company can now lay track, build stations and buy cars, linking the districts and easing the roads.'];
  }
  if (resolutionId === 'oceanParkDevelopmentProject') {
    return zh
      ? [`${title}獲立法會通過，海洋公園正式解鎖，可以 $22,000 興建 8×8 項目。`, '康文部門將籌備選址，預計帶動家庭消閒及旅遊。']
      : [`${title} has been approved and Ocean Park is unlocked: the 8x8 park can now be built for $22,000.`, 'Planning for a site begins, with family leisure and tourism expected to benefit.'];
  }
  if (resolutionId === 'muiKinKwokMatch' && outcome === 'bench_warmer_refund') {
    return zh
      ? [`${title}失敗。梅建國全程九十分鐘坐在後備席，最後四十秒才出場揮手離場。`, `購票市民要求回水，事件令城市被世界恥笑。退款成本為 $${Number(extra.refundCost || 0).toLocaleString()}。`]
      : [`${title} failed: Mui Kin-kwok sat on the bench for all 90 minutes and appeared only for the final 40 seconds to wave before leaving.`, `Ticket holders demanded refunds and the city became an international joke. Refund cost: $${Number(extra.refundCost || 0).toLocaleString()}.`];
  }
  if (resolutionId === 'aiAntiDrugGirlGroup' && outcome === 'glamourised_drugs_backfire') {
    return zh
      ? ['AI 禁毒女團的兩分鐘影片有一分三十秒是性感舞蹈及介紹毒品。', '女團沒有宣傳禁毒，效果反而鼓吹毒品，導致犯罪率及城市恥笑度上升。']
      : ['The AI anti-drug girl group devoted 90 seconds of its two-minute video to sexualised dancing and introducing drugs.', 'It failed to promote an anti-drug message and instead encouraged drug use, increasing crime and city ridicule.'];
  }
  const droneFailureFacts = {
    noise_complaints: zh ? '煙花及無人機表演引發大量噪音投訴，居民批評活動擾民。' : 'The fireworks and drone show drew widespread noise complaints from residents.',
    drone_crash: zh ? '表演期間有無人機失控墜毀，引發安全及擾民爭議。' : 'Drones lost control and crashed during the show, causing safety and nuisance concerns.',
    drones_wrong_city: zh ? '整批無人機飛到隔離城市完成表演，香城市民留在原地甚麼也看不到。' : 'The entire drone fleet flew to the neighbouring city and performed there, leaving local spectators with nothing to see.',
    typhoon_cancelled: zh ? '每一場表演都因八號或以上風球取消，整個節目一場都冇放過。' : 'Every show was cancelled under a No. 8 signal or higher; not one performance took place.',
  };
  if (resolutionId === 'leagueMatchday') {
    return zh
      ? (outcome === 'success'
        ? [`城超聯主場日圓滿舉行，${title}吸引大批球迷入場，主場館內外氣氛熾熱。`, '球場周邊交通繁忙，但商戶及旅遊收益顯著上升。']
        : [`${title}演變成場外混亂，球迷與保安一度爆發衝突。`, `活動部分退款，退款成本為 $${Number(extra.refundCost || 0).toLocaleString()}，城市恥笑度上升。`])
      : (outcome === 'success'
        ? [`${title} drew a packed crowd to the League Stadium in a lively atmosphere.`, 'Traffic around the stadium was heavy, but nearby businesses and tourism revenue jumped.']
        : [`${title} descended into chaos outside the gates after fans clashed with security.`, `Partial refunds were issued at a cost of $${Number(extra.refundCost || 0).toLocaleString()}, and the city's ridicule score rose.`]);
  }
  if (resolutionId === 'fantasyFingHeungShing') {
    const cancelled = Number(extra.cancelledCount || 0);
    const summary = zh
      ? `全年共安排 ${Number(extra.showCount || 4)} 場，成功 ${Number(extra.successCount || 0)} 場、失敗 ${Number(extra.failureCount || 0)} 場${cancelled ? `、因風球取消 ${cancelled} 場` : ''}。`
      : `${Number(extra.showCount || 4)} shows were scheduled: ${Number(extra.successCount || 0)} succeeded, ${Number(extra.failureCount || 0)} failed${cancelled ? ` and ${cancelled} were cancelled for a typhoon signal` : ''}.`;
    return [droneFailureFacts[outcome] || (zh ? '四場煙花表演順利完成，帶動旅遊及城市吸引力。' : 'All four fireworks shows were completed successfully, boosting tourism and attractiveness.'), summary];
  }
  return [zh
    ? `${title}結果已經揭曉：${outcome === 'success' ? '活動成功，為城市帶來正面效益。' : '活動失敗，市民要求主責官員交代。'}`
    : `${title} has concluded: the event ${outcome === 'success' ? 'succeeded and benefited the city' : 'failed, prompting demands for an explanation'}.`];
}

function buildLocalResolutionArticle(event) {
  const language = getResolutionNewsLanguage();
  const zh = councilNewsIsChinese(language);
  const { resolutionId, outcome, ...extra } = event.gameplayOutcome;
  const names = event.characterIds.map(getCouncilNewsOfficialDisplayName);
  const lead = names[0] || '';
  const partner = names[1] || lead;
  const critic = names[2] || partner;
  const title = t(getCouncilResolutionDefinition(resolutionId)?.titleKey || '');
  const success = outcome === 'success';
  let headline = zh ? `${lead}公布${title}${success ? '成功' : '失敗'}` : `${lead}: ${title} ${success ? 'succeeds' : 'fails'}`;
  const cancelled = outcome === 'typhoon_cancelled';
  let subhead = zh ? `${partner}交代活動結果　${critic}回應市民關注` : `${partner} explains the result as ${critic} responds to residents`;
  let quote = zh ? (success ? '結果證明城市有能力辦好大型活動。' : '我們會檢討事件，向市民清楚交代。') : (success ? 'The result shows our city can deliver a major event.' : 'We will review what happened and give residents a clear account.');

  if (resolutionId === 'roseGardenAirportProject') {
    headline = zh ? '【我愛玫瑰園】計劃獲立法會通過　新機場正式解鎖' : 'I Love the Rose Garden project approved; new airport unlocked';
    subhead = zh ? `${lead}宣布完成審議　政府將展開新機場選址及工程準備` : `${lead} confirms the vote as airport planning moves ahead`;
    quote = zh ? '議會批准代表城市已具備人口、財政及經濟條件，機場工程可以正式啟動。' : 'Approval confirms the city is ready to begin the airport project.';
  } else if (resolutionId === 'metroRailwayFunding') {
    headline = zh ? `${title}獲通過　市庫注資地下鐵路` : `${title} approved: the treasury funds the metro`;
    subhead = zh ? `${lead}宣布撥款　${partner}期望地鐵紓緩路面交通` : `${lead} announces the grant as ${partner} looks to the metro to ease the roads`;
    quote = zh ? '地下鐵路係城市未來幾十年嘅骨幹，政府有責任帶頭投資。' : 'A metro is the backbone of the city for decades to come; the government should lead the investment.';
  } else if (resolutionId === 'lightRailFunding') {
    headline = zh ? `${title}獲通過　市庫注資輕便鐵路` : `${title} approved: the treasury funds the light rail`;
    subhead = zh ? `${lead}宣布撥款　${partner}期望輕鐵連接各區` : `${lead} announces the grant as ${partner} looks to the light rail to link the districts`;
    quote = zh ? '輕鐵係新市鎮嘅血脈，街坊出入唔使再靠塞車嘅馬路。' : 'The light rail is a new town\'s lifeblood: residents no longer depend on jammed roads.';
  } else if (resolutionId === 'oceanParkDevelopmentProject') {
    headline = zh ? '【海洋公園發展計劃】獲通過　香城將有自己嘅海洋公園' : 'Ocean Park Development Project approved; the city will have its own Ocean Park';
    subhead = zh ? `${lead}宣布展開選址　${partner}期望帶動家庭旅遊` : `${lead} begins site planning as ${partner} looks to family tourism`;
    quote = zh ? '海洋公園會成為市民同旅客共同嘅回憶。' : 'Ocean Park will become a shared memory for residents and visitors alike.';
  } else if (resolutionId === 'leagueMatchday' && outcome === 'pitch_invasion_chaos') {
    headline = zh ? '城超聯主場日變混戰　球迷衝落場與保安爆衝突' : 'League matchday descends into a pitch invasion';
    subhead = zh ? `${lead}宣布部分退款　${critic}要求檢討保安安排` : `${lead} announces partial refunds as ${critic} demands a security review`;
    quote = zh ? '我們會檢討人流及保安安排，確保下次比賽安全進行。' : 'We will review crowd and security arrangements so the next match is safe.';
  } else if (resolutionId === 'fantasyFingHeungShing' && cancelled) {
    headline = zh ? '幻彩 fing 香城全年遇風球　一場煙花都冇放過' : 'Every Fantasy fing Heung Shing show cancelled by typhoon signals';
    subhead = zh ? `${lead}稱安全第一　${critic}質疑錢使咗去邊` : `${lead} puts safety first as ${critic} asks where the money went`;
    quote = zh ? '八號風球下取消表演係正確決定，市民安全最重要。' : 'Cancelling under a No. 8 signal was right; public safety comes first.';
  } else if (resolutionId === 'muiKinKwokMatch' && outcome === 'bench_warmer_refund') {
    headline = zh ? `梅建國坐足九十分鐘　落場揮手四十秒即離場` : 'Mui Kin-kwok benched for 90 minutes, waves for 40 seconds and leaves';
    subhead = zh ? `市民要求回水　${lead}被追問誰批准合約` : `Fans demand refunds as ${lead} is pressed over the contract`;
    quote = zh ? '表演時間與市民期望有落差，我們會處理回水安排。' : 'The appearance fell short of expectations; we will handle refund arrangements.';
  } else if (resolutionId === 'menaConcert' && outcome === 'success') {
    headline = zh ? '韓國天團「咩拿」訪港　大批市民接機迫爆機場' : 'Korean supergroup Meena greeted by huge airport crowd';
    subhead = zh ? `${lead}親自迎接　被質疑利用公權追星` : `${lead} personally welcomes group amid questions over use of office`;
    quote = zh ? '親自接機是文化交流工作，並不是利用公權追星。' : 'The airport welcome was cultural work, not celebrity chasing with public office.';
  } else if (resolutionId === 'tourEverywhere') {
    headline = zh ? `${lead}落實「無處不旅遊」　旅行團參觀公屋天台曬果皮` : `${lead} sends tour groups to public-housing rooftop`;
    subhead = zh ? '居民批評日常生活被當景點　街坊要求停止擾民' : 'Residents say daily life has been turned into a tourist attraction';
    quote = zh ? '旅遊推廣不應影響居民生活，行程安排會作出調整。' : 'Tourism promotion should not disrupt residents, and routes will be adjusted.';
  } else if (resolutionId === 'aiAntiDrugGirlGroup' && outcome === 'glamourised_drugs_backfire') {
    headline = zh ? `禁毒女團性感介紹毒品九十秒　宣傳片被轟反向教育` : 'Anti-drug group spends 90 seconds glamorising drugs';
    subhead = zh ? `犯罪及恥笑度上升　${lead}否認政府刻意鼓吹毒品` : `Crime and ridicule rise as ${lead} denies promoting drug use`;
    quote = zh ? '影片完全偏離禁毒原意，相關內容會立即檢討。' : 'The video departed completely from its anti-drug purpose and will be reviewed immediately.';
  } else if (resolutionId === 'fantasyFingHeungShing' && outcome === 'drones_wrong_city') {
    headline = zh ? `全批無人機飛到隔離城市　香城市民留在原地望天` : 'Entire drone fleet performs over neighbouring city';
    subhead = zh ? `${lead}承認航道出錯　${critic}要求公開調查` : `${lead} admits route error as ${critic} demands an inquiry`;
  } else if (resolutionId === 'fantasyFingHeungShing' && outcome === 'drone_crash') {
    headline = zh ? `無人機表演中途墜毀　${lead}稱大部分零件已尋回` : `Drones crash during show; ${lead} says most parts recovered`;
    subhead = zh ? `${partner}承認事故擾民　安全安排受質疑` : `${partner} acknowledges nuisance as safety planning is questioned`;
  } else if (resolutionId === 'fantasyFingHeungShing' && outcome === 'noise_complaints') {
    headline = zh ? `幻彩 fing 香城變噪音災難　居民投訴表演擾民` : 'Fantasy fing Heung Shing becomes a noise nuisance';
    subhead = zh ? `${lead}承諾檢討　${critic}批評低估居民感受` : `${lead} promises review after ${critic} criticises poor planning`;
  }

  const facts = event.facts;
  const cityName = city.name || (typeof getDefaultCityName === 'function' ? getDefaultCityName() : '');
  const social = buildResolutionForumActivity(event, { lead, partner, critic });
  const article = {
    headline,
    subhead,
    body: [
      facts[0] || '',
      `${facts[1] || ''}${zh ? ` 主責官員${lead}與${partner}交代事件，${critic}亦要求政府回應事件對${cityName}的實際影響。` : ` ${lead} and ${partner} addressed the event, while ${critic} called for a response to its impact on ${cityName}.`}`,
    ],
    quote,
    quoteSpeakerId: event.quoteSpeakerId,
    social,
    source: 'local',
  };
  return language === 'ja'
    ? localizeResolutionArticleJapanese(article, event, { lead, partner, critic, title })
    : article;
}

function localizeResolutionArticleJapanese(article, event, names) {
  const { resolutionId, outcome, refundCost = 0, showCount = 4, successCount = 0, failureCount = 0 } = event.gameplayOutcome;
  const { lead, partner, critic, title } = names;
  const result = {
    ...article,
    headline: `${lead}、${title}の${outcome === 'success' ? '成功' : '失敗'}を発表`,
    subhead: `${partner}が結果を説明、${critic}は市民への説明を要求`,
    body: [`${title}の実施結果が発表された。`, `${lead}と${partner}が対応を説明し、${critic}は都市への影響を公開するよう求めた。`],
    quote: outcome === 'success' ? '大型イベントを実行できる都市の力を示しました。' : '結果を検証し、市民に説明します。',
  };
  if (resolutionId === 'roseGardenAirportProject') Object.assign(result, {
    headline: `${title}が議会を通過　新空港が解禁`,
    subhead: `${lead}が審議終了を発表、用地選定と工事準備へ`,
    body: ['新空港の建設が解禁され、12×12の空港を$150,000で建設できるようになった。', '観光・物流・高級商業への波及が期待されている。'],
    quote: '議会の承認は、人口・財政・経済の条件が整った証です。',
  });
  else if (resolutionId === 'metroRailwayFunding') Object.assign(result, {
    headline: `${title}が議会を通過　市庫が地下鉄に出資`,
    subhead: `${lead}が拠出を発表、${partner}は渋滞緩和に期待`,
    body: [`市庫から$${Number(event.gameplayOutcome.grant || event.gameplayOutcome.cost || 0).toLocaleString()}を交通会社に拠出し、地下鉄の建設に限って使われる。`, '駅、トンネル、列車の整備に充て、道路の混雑を和らげ、駅周辺の発展を促す見込み。'],
    quote: '地下鉄は今後数十年の都市の骨格です。政府が率先して投資すべきです。',
  });
  else if (resolutionId === 'lightRailFunding') Object.assign(result, {
    headline: `${title}が議会を通過　市庫がライトレールに出資`,
    subhead: `${lead}が拠出を発表、${partner}は各地区の連絡に期待`,
    body: [`市庫から$${Number(event.gameplayOutcome.grant || event.gameplayOutcome.cost || 0).toLocaleString()}を交通会社に拠出し、ライトレールの建設に限って使われる。ライトレールが解禁された。`, '線路、駅、車両の整備に充て、各地区を結び道路の混雑を和らげる見込み。'],
    quote: 'ライトレールはニュータウンの生命線です。渋滞する道路に頼らずに移動できます。',
  });
  else if (resolutionId === 'oceanParkDevelopmentProject') Object.assign(result, {
    headline: `${title}が議会を通過　香城にオーシャンパーク誕生へ`,
    subhead: `${lead}が用地選定を開始、${partner}は家族観光に期待`,
    body: ['オーシャンパークが解禁され、8×8の施設を$22,000で建設できるようになった。', '家族のレジャーと観光への効果が期待されている。'],
    quote: 'オーシャンパークは市民と旅行者の共通の思い出になります。',
  });
  else if (resolutionId === 'leagueMatchday' && outcome === 'pitch_invasion_chaos') Object.assign(result, {
    headline: '城超聯ホームゲームが大混乱　ファンが乱入し警備と衝突',
    subhead: `${lead}が一部返金を発表、${critic}は警備体制の見直しを要求`,
    body: ['試合当日、ファンがピッチに乱入し、警備員と一時衝突した。', `一部返金の費用は$${Number(refundCost).toLocaleString()}。都市の嘲笑度も上昇した。`],
    quote: '人の流れと警備体制を見直し、次の試合の安全を確保します。',
  });
  else if (resolutionId === 'muiKinKwokMatch' && outcome === 'bench_warmer_refund') Object.assign(result, {
    headline: '梅建国、90分ベンチ　最後の40秒だけ手を振って退場',
    subhead: `観客が返金要求　${lead}に契約責任を問う声`,
    body: [`梅建国は90分間ベンチに座り、最後の40秒だけ登場して手を振り、すぐに退場した。`, `観客は返金を要求し、市は世界の笑いものに。返金費用は$${Number(refundCost).toLocaleString()}。`],
  });
  else if (resolutionId === 'menaConcert' && outcome === 'success') Object.assign(result, {
    headline: '韓国人気グループ「Meena」到着、空港に大勢のファン',
    subhead: `${lead}が自ら出迎え、公職を使った推し活との疑い`,
    body: ['韓国の人気グループMeenaを大勢の市民が出迎えた。', `${lead}の空港出迎えについて、公務なのか個人的な推し活なのか議論が起きている。`],
  });
  else if (resolutionId === 'tourEverywhere') Object.assign(result, {
    headline: `${lead}の「どこでも観光」、団地屋上の干し物まで観光地に`,
    subhead: '住民の日常が見世物になったとして迷惑を訴える声',
    body: ['旅行団が団地屋上を訪れ、住民の干し物や日常生活を撮影した。', `${critic}は観光振興と私生活の境界を明確にするよう求めた。`],
  });
  else if (resolutionId === 'aiAntiDrugGirlGroup' && outcome === 'glamourised_drugs_backfire') Object.assign(result, {
    headline: '薬物防止AIガールズ、90秒にわたり薬物を美化',
    subhead: `犯罪と都市の嘲笑度が上昇　${lead}は意図的な宣伝を否定`,
    body: ['2分の動画のうち90秒がセクシーなダンスと薬物紹介に使われた。', '薬物防止のはずが使用を促す内容となり、犯罪率と都市の嘲笑度が上昇した。'],
  });
  else if (resolutionId === 'fantasyFingHeungShing') {
    const drone = {
      drones_wrong_city: ['ドローン全機が隣の街へ　香城市民は空を見るだけ', '飛行経路の誤りを認め、公開調査を求める声'],
      drone_crash: ['ドローンショー中に墜落　部品の大半は回収', '安全対策と住民への迷惑を巡り批判'],
      noise_complaints: ['「幻彩 fing 香城」が騒音問題に　住民から苦情', '当局は見直しを約束、市民感情を軽視したとの声'],
      typhoon_cancelled: ['「幻彩 fing 香城」、台風で全公演中止　花火は一発も上がらず', '安全優先と当局、費用の行方を問う声も'],
      success: ['4回の光のショーが成功　観光人気を押し上げ', '年間プログラムが無事終了'],
    }[outcome] || ['光のショー年間結果を発表', '市民が費用対効果を議論'];
    Object.assign(result, { headline: drone[0], subhead: drone[1], body: [`年間${showCount}回のうち成功${successCount}回、失敗${failureCount}回。`, `${lead}と${critic}が結果を巡って意見を交わした。`] });
  }
  return result;
}

function buildResolutionForumActivity(event, names) {
  const zh = councilNewsIsChinese(getResolutionNewsLanguage());
  const { resolutionId, outcome } = event.gameplayOutcome;
  const ridicule = Math.max(0, Number(city.cityRidicule) || 0);
  const seed = typeof hashCouncilEffectSeed === 'function'
    ? hashCouncilEffectSeed(`${resolutionId}:${outcome}:${city.year}:${city.month}`)
    : 0.5;
  const failed = outcome !== 'success';
  const scale = 900 + Math.round(seed * 2400) + Math.round(ridicule * 85);
  const commentsByOutcome = {
    bench_warmer_refund: zh
      ? [['回水苦主', '我買飛唔係睇佢坐後備席。'], ['四十秒球迷', '揮手四十秒都夠膽叫表演賽。']]
      : [['Refund Please', 'I paid for a match, not a view of the bench.'], ['Forty-Second Fan', 'A 40-second wave is not an exhibition match.']],
    glamourised_drugs_backfire: zh
      ? [['家長關注組', '究竟呢條片係禁毒，定係毒品宣傳？'], ['影片剪接員', '兩分鐘有九十秒跳舞，禁毒訊息去咗邊？']]
      : [['Concerned Parent', 'Was this anti-drug education or a drug advertisement?'], ['Video Editor', 'Where was the anti-drug message in this two-minute video?']],
    noise_complaints: zh
      ? [['失眠街坊', '得五秒表演，但投訴電話打足成晚。'], ['海旁居民', '下次可唔可以先問吓附近居民？']]
      : [['Sleepless Resident', 'Five seconds of show, a whole night of complaints.'], ['Harbour Neighbour', 'Could residents be consulted next time?']],
    drone_crash: zh
      ? [['抬頭望天', '大部分零件搵得返，即係仲有啲未搵返？'], ['安全第一', '呢個解釋完全令人更加擔心。']]
      : [['Looking Up', 'Most parts recovered means some are still missing?'], ['Safety First', 'That explanation is not reassuring.']],
    drones_wrong_city: zh
      ? [['香城觀眾', '隔離城市免費睇，我哋畀錢望天。'], ['隔離城市居民', '多謝香城送表演過嚟。']]
      : [['Local Spectator', 'The neighbours watched for free while we stared at the sky.'], ['Neighbouring Resident', 'Thanks for sending us the show.']],
  };
  const comments = commentsByOutcome[outcome] || (zh
    ? [['香城街坊', failed ? '又要市民埋單，主責官員要交代。' : '今次效果唔錯，希望唔好超支。'], ['城市觀察員', `${names.critic}應該公開完整成效數據。`]]
    : [['City Resident', failed ? 'Residents are paying again; officials owe us an explanation.' : 'A good result—provided it stayed on budget.'], ['City Watcher', `${names.critic} should publish the full results.`]]);
  comments.push({
    author: names.critic,
    text: zh ? '我會在下次會議跟進事件，要求主責部門公開交代。' : 'I will follow this up at the next meeting and seek a full account.',
  });
  let namedComments = comments.map((comment, index) => {
    if (!Array.isArray(comment)) return comment;
    return {
      author: typeof getExamForumCitizenName === 'function'
        ? getExamForumCitizenName(`${resolutionId}:${outcome}:${city.year}:${city.month}:${index}`)
        : comment[0],
      text: comment[1],
    };
  });
  if (getResolutionNewsLanguage() === 'ja') {
    const japanese = {
      bench_warmer_refund: ['試合を見に来たのであって、ベンチを見に来たのではない。', '40秒手を振るだけで親善試合とは言えない。'],
      glamourised_drugs_backfire: ['これは薬物防止なのか、それとも薬物広告なのか。', '2分中90秒がダンス。防止メッセージはどこへ？'],
      noise_complaints: ['ショーは5秒、苦情電話は一晩中。', '次回は近隣住民にも先に聞いてほしい。'],
      drone_crash: ['「大部分を回収」は、まだ未回収があるということ？', '説明を聞いたら余計に不安になった。'],
      drones_wrong_city: ['隣の街は無料、こちらは料金を払って空を見る。', '香城からショーを送ってくれてありがとう。'],
    }[outcome] || [failed ? 'また市民負担。担当者は説明を。' : '今回は良い結果。予算超過がなければ。', `${names.critic}は全データを公開すべきだ。`];
    namedComments = namedComments.map((comment, index) => ({
      ...comment,
      text: index < japanese.length ? japanese[index] : '次回会議で追及し、担当部門に説明を求めます。',
    }));
  }
  return {
    likes: Math.round(scale * (failed ? 0.45 : 1.2)).toLocaleString(),
    laughs: Math.round(scale * (failed ? 1.5 + ridicule / 45 : 0.18)).toLocaleString(),
    angry: Math.round(scale * (failed ? 0.9 : 0.08)).toLocaleString(),
    commentCount: Math.round(scale * (failed ? 0.72 : 0.24)).toLocaleString(),
    shares: Math.round(scale * (failed ? 1.08 : 0.38)).toLocaleString(),
    comments: namedComments,
  };
}

function saveResolutionArticle(event, article) {
  const history = city.council?.resolutionHistory;
  if (!Array.isArray(history)) return;
  const record = [...history].reverse().find((item) => item.resolutionId === event.gameplayOutcome.resolutionId && !item.newspaper);
  if (record) record.newspaper = { ...article };
  if (typeof queueCityChangeAutosave === 'function') queueCityChangeAutosave();
}

function getResolutionForumImage(resolutionId, outcome) {
  const images = {
    roseGardenAirportProject: 'UI/news/airportProjectApproved.webp',
    muiKinKwokMatch: 'UI/news/footballStarVisit.webp',
    menaConcert: 'UI/news/koreanStarVisit.webp',
    aiAntiDrugGirlGroup: 'UI/news/AIAntidrugCampagin.webp',
    tourEverywhere: 'UI/news/touringEverywhere.webp',
  };
  if (resolutionId === 'fantasyFingHeungShing') {
    return outcome === 'success' ? 'UI/news/nightDroneShowSucceed.webp' : 'UI/news/nightDroneShowFailed.webp';
  }
  return images[resolutionId] || '';
}

async function announceCouncilResolutionNews(resolutionId, outcome, extra = {}) {
  const event = buildCouncilResolutionNewsEvent(resolutionId, outcome, extra);
  if (!event) return;
  const fallback = buildLocalResolutionArticle(event);
  let article = fallback;
  if (typeof requestCouncilCharacterNews === 'function') {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 4000);
    try {
      const generated = await requestCouncilCharacterNews(event, {
        addToTicker: false,
        signal: controller.signal,
      });
      if (generated?.headline && generated?.body) {
        const newsLanguage = getResolutionNewsLanguage();
        const leadName = getCouncilNewsOfficialDisplayName(event.characterIds[0]);
        const partnerName = event.characterIds[1] ? getCouncilNewsOfficialDisplayName(event.characterIds[1]) : '';
        const criticName = event.characterIds[2] ? getCouncilNewsOfficialDisplayName(event.characterIds[2]) : '';
        let subhead = generated.subhead || fallback.subhead;
        let body = generated.body;
        const generatedText = `${generated.headline} ${subhead} ${body}`;
        if (leadName && !generatedText.includes(leadName)) {
          subhead = councilNewsIsChinese(newsLanguage)
            ? `${leadName}回應事件　${subhead}`
            : newsLanguage === 'ja' ? `${leadName}が事件に回答　${subhead}` : `${leadName} responds — ${subhead}`;
        }
        if (partnerName && !`${generated.headline} ${subhead} ${body}`.includes(partnerName)) {
          body += councilNewsIsChinese(newsLanguage)
            ? ` ${partnerName}亦有參與交代事件。`
            : newsLanguage === 'ja' ? ` ${partnerName}も結果について説明した。` : ` ${partnerName} also addressed the result.`;
        }
        if (criticName && !`${generated.headline} ${subhead} ${body}`.includes(criticName)) {
          body += councilNewsIsChinese(newsLanguage)
            ? ` ${criticName}表示會成立小組研究事件，網民則追問小組會否再成立另一個小組。`
            : newsLanguage === 'ja' ? ` ${criticName}は検討会の設置を表明。掲示板では、その検討会が別の検討会を作るのかと皮肉られた。` : ` ${criticName} proposed a review group, prompting users to ask whether it would create another review group.`;
        }
        article = {
          headline: generated.headline,
          subhead,
          body: [body],
          quote: generated.quote || fallback.quote,
          quoteSpeakerId: generated.quoteSpeakerId || fallback.quoteSpeakerId,
          social: fallback.social,
          source: 'ai',
        };
      }
    } catch (error) {
      console.warn('[Council Resolution Newspaper]', error);
    } finally {
      window.clearTimeout(timeoutId);
    }
  }
  article.image = getResolutionForumImage(resolutionId, outcome);
  if (typeof addCityNews === 'function') addCityNews(article.headline);
  let forumPost = null;
  if (typeof addForumPost === 'function') {
    const history = city.council?.resolutionHistory || [];
    const historyRecord = [...history].reverse().find((item) =>
      item.resolutionId === resolutionId && !item.forumPostId);
    const resolutionMonthIndex = Number(historyRecord?.completedMonthIndex
      ?? historyRecord?.reportDueMonthIndex
      ?? historyRecord?.approvedMonthIndex);
    forumPost = addForumPost(article, {
      id: event.id,
      category: outcome === 'success' ? '城市發展' : '城中熱話',
      outcome,
      resolutionId,
      resolutionMonthIndex: Number.isFinite(resolutionMonthIndex) ? resolutionMonthIndex : -1,
    });
    if (historyRecord && forumPost) historyRecord.forumPostId = forumPost.id;
  }
  if (typeof showResolutionNewspaper === 'function') showResolutionNewspaper(article, forumPost?.id || '');
  saveResolutionArticle(event, article);
}

function announceOfficialProfileNews(officialId) {
  const event = buildOfficialProfileNewsEvent(officialId);
  if (!event) return;

  // The primary, visible payoff for this click is showOfficialInterviewQuote()
  // in council-ui.js swapping the belief blockquote next to the official's
  // portrait - addCityNews() below only pushes into cityNewsFeed (hud.js),
  // an array nothing in the UI reads, so it's just a background record, not
  // the user-facing confirmation (a toast here would just duplicate the same
  // quote text already being shown inline).
  const fallbackText = getCouncilNewsFallbackText(event);
  if (fallbackText && typeof addCityNews === 'function') addCityNews(fallbackText);

  if (typeof requestCouncilCharacterNews === 'function') {
    requestCouncilCharacterNews(event).catch((error) => console.warn('[Council News]', error));
  }
}

// The Observatory Director is the in-world voice for typhoon signals — in reality
// signal decisions are objective/technical, but narratively this is her call to announce.
const TYPHOON_STAGE_FALLBACK_KEY = {
  signal1: 'council.news.typhoon.signal1',
  signal3: 'council.news.typhoon.signal3',
  signal8: 'council.news.typhoon.signal8',
  signal9: 'council.news.typhoon.signal9',
  signal10: 'council.news.typhoon.signal10',
  none: 'council.news.typhoon.cancelled',
};

function buildTyphoonSignalNewsEvent(name, stage, windKph) {
  if (!name) return null;
  const officialName = getCouncilNewsOfficialDisplayName('observatory_head');
  const displayName = typeof getTyphoonDisplayName === 'function' ? getTyphoonDisplayName(name) : name;
  const signalNumber = typeof TYPHOON_SIGNAL_NUMBER === 'object' ? (TYPHOON_SIGNAL_NUMBER[stage] || '') : '';
  const factKey = stage === 'none' ? 'council.newsFact.typhoonCancelled' : 'council.newsFact.typhoonSignal';
  const facts = [t(factKey, { name: displayName, signal: signalNumber, wind: String(windKph) })];
  return {
    id: `typhoon-${name}-${stage}-${city.tick}`,
    storyKind: 'council_character',
    eventType: 'typhoon_signal',
    year: city.year,
    month: city.month,
    tick: city.tick,
    absurdity: 0,
    characterIds: ['observatory_head'],
    facts,
    quoteSpeakerId: 'observatory_head',
    gameplayOutcome: null,
    fallbackHeadlineKey: TYPHOON_STAGE_FALLBACK_KEY[stage] || null,
    fallbackHeadlineParams: { official: officialName, name: displayName, signal: signalNumber, wind: String(windKph) },
    dedupeTags: ['typhoon', name, stage],
  };
}

function announceTyphoonSignalChange(name, stage, windKph) {
  const event = buildTyphoonSignalNewsEvent(name, stage, windKph);
  if (!event) return;

  const fallbackText = getCouncilNewsFallbackText(event);
  if (fallbackText && typeof addCityNews === 'function') addCityNews(fallbackText);

  if (typeof requestCouncilCharacterNews === 'function') {
    requestCouncilCharacterNews(event).catch((error) => console.warn('[Council News]', error));
  }
}
