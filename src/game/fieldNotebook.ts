export const TRACE_INSPECT_RADIUS = 3.2;

export interface FieldNotebookEntryDef {
  traceId: string;
  title: string;
  zoneLabel:
    | 'İskele'
    | 'İskele Ucu'
    | 'Ev Duvarı'
    | 'Kilitli Ev'
    | 'Güney Evi'
    | 'Kuzey Evi'
    | 'Batı Evi'
    | 'Arka Bahçe'
    | 'Sahil Sokağı'
    | 'Kuzey Meydanı'
    | 'Güney Meydanı'
    | 'Deniz Feneri';
  /** Strictly factual, neutral physical observation — never interprets motive, guilt, or puzzle answers. */
  observation: string;
}

export interface ActiveTraceInspectTarget {
  traceId: string;
  title: string;
  zoneLabel: FieldNotebookEntryDef['zoneLabel'];
  alreadyLogged: boolean;
}

export interface NotebookLoggedNotice {
  traceId: string;
  title: string;
  observation: string;
}

export interface FieldNotebookSnapshot {
  entries: FieldNotebookEntryDef[];
  loggedCount: number;
  totalTraceCount: number;
  activeInspectTarget: ActiveTraceInspectTarget | null;
  lastLoggedNotice: NotebookLoggedNotice | null;
}

export interface InspectableTraceCandidate {
  traceId: string;
  distance: number;
  illuminatedByLantern: boolean;
  lanternActive: number;
}

export const FIELD_NOTEBOOK_ENTRY_DEFS: readonly FieldNotebookEntryDef[] = [
  {
    traceId: 'trace_pier_mark',
    title: 'İskele Tuz İzi',
    zoneLabel: 'İskele',
    observation:
      'Islak tahtaların üzerinde beyaz tuz tabakası ve kehribar boyalı kablo kılıfı sıyrığı görülüyor.',
  },
  {
    traceId: 'trace_arrow_1',
    title: 'İskele Çıkış Çizgisi',
    zoneLabel: 'İskele',
    observation:
      'Rıhtım taşında tebeşire benzer soluk bir yön çizgisi sokağın batısına doğru uzanıyor.',
  },
  {
    traceId: 'trace_arrow_2',
    title: 'Sokak Taşı İşareti',
    zoneLabel: 'Sahil Sokağı',
    observation:
      'Islak parke taşlarında önceki işaretle aynı yönde sürtünme ve soluk tebeşir kalıntısı var.',
  },
  {
    traceId: 'trace_arrow_3',
    title: 'Avlu Giriş İzi',
    zoneLabel: 'Ev Duvarı',
    observation:
      'Taş zeminde evin yan duvarına doğru yönelen kesik bir bakım çizgisi fark ediliyor.',
  },
  {
    traceId: 'trace_house_wall',
    title: 'Ev Duvarı Bakım İzi',
    zoneLabel: 'Ev Duvarı',
    observation:
      'Duvar dibinde tuz lekeleri ve üçgen, daire, kare biçimli soluk bakım sembolleri seçiliyor.',
  },
  {
    traceId: 'trace_arrow_4',
    title: 'Duvar Kenarı Çizgisi',
    zoneLabel: 'Ev Duvarı',
    observation:
      'Kaldırım boyunca kuzeye, yol kenarına yönelen silik bir çizik ve kablo izi uzanıyor.',
  },
  {
    traceId: 'trace_roadside_box',
    title: 'Yol Kenarı Röle İzi',
    zoneLabel: 'Sahil Sokağı',
    observation:
      'Kapağın çevresinde dört paralel hat çentiği ve ıslanmış metal aşınması görülüyor.',
  },
  {
    traceId: 'trace_arrow_5',
    title: 'Jeneratör Yaklaşım İzi',
    zoneLabel: 'Sahil Sokağı',
    observation:
      'Taşların arasında jeneratör bölmesine doğru çekilmiş eski bir kanal izi ve soluk çizgi var.',
  },
  {
    traceId: 'trace_gen_skid',
    title: 'Jeneratör Bakım İzi',
    zoneLabel: 'Sahil Sokağı',
    observation:
      'Beton zeminde ağır bir gövdenin sürüklenme izi ve eski yağ ile is lekesi seçiliyor.',
  },
  {
    traceId: 'trace_lamp_trench',
    title: 'Lamba Hattı Kanalı',
    zoneLabel: 'Sahil Sokağı',
    observation:
      'Jeneratörden sokak lambasına uzanan dar hendekte dolgu taşlarının yer yer yenilendiği görülüyor.',
  },
  {
    traceId: 'trace_south_plaza_scuff',
    title: 'Güney Meydan Sürüklenme İzi',
    zoneLabel: 'Güney Meydanı',
    observation:
      'Taş zeminde güneyden sokağa doğru çekilmiş ağır bir tekerlek ve ahşap sürtünme izi seçiliyor.',
  },
  {
    traceId: 'trace_south_bench_mark',
    title: 'Bank Önü Çizik İzi',
    zoneLabel: 'Güney Meydanı',
    observation:
      'Bankın önündeki ıslak taşlarda tebeşirle çizilmiş soluk bir yön ve numara kalıntısı duruyor.',
  },
  {
    traceId: 'trace_west_garden_wheel',
    title: 'Arka Bahçe Tekerlek İzi',
    zoneLabel: 'Arka Bahçe',
    observation:
      'Evin arka duvarına paralel uzanan iki ince tekerlek izi ve kurumuş tuz birikintisi görülüyor.',
  },
  {
    traceId: 'trace_west_wall_chalk',
    title: 'Bahçe Duvarı Yön İzi',
    zoneLabel: 'Arka Bahçe',
    observation:
      'Kuzey geçidine doğru dönen silik bir bakım çizgisi ve sürtünmüş sıva parçaları fark ediliyor.',
  },
  {
    traceId: 'trace_north_yard_spool',
    title: 'Kablo Makarası İzi',
    zoneLabel: 'Kuzey Meydanı',
    observation:
      'Taş zeminde yuvarlanan ağır bir makaranın bıraktığı koyu çember izi ve küçük tel parçaları var.',
  },
  {
    traceId: 'trace_north_shed_door',
    title: 'Depo Önü Bakım Çentiği',
    zoneLabel: 'Kuzey Meydanı',
    observation:
      'Kulübe kapısının eşiğinde eski yağ lekesi ve üç paralel ölçüm çizgisi seçiliyor.',
  },
  {
    traceId: 'trace_north_seawall_mark',
    title: 'Kuzey Rıhtım Tuz İzi',
    zoneLabel: 'Kuzey Meydanı',
    observation:
      'Deniz duvarının dibinde ıslak tuz birikintisi ve bakır oksitlenmesine benzer soluk bir leke var.',
  },
  {
    traceId: 'trace_pier_end_mooring',
    title: 'İskele Ucu Halat İzi',
    zoneLabel: 'İskele Ucu',
    observation:
      'Geniş tahta platformda babaya sarılıp sürüklenmiş kalın bir halatın ve tuzlu suyun izi görülüyor.',
  },
  {
    traceId: 'trace_locked_house_floor',
    title: 'Kilitli Ev Zemin İzi',
    zoneLabel: 'Kilitli Ev',
    observation:
      'Ahşap döşeme üzerinde kapıdan çalışma masasına doğru uzanan tuzlu ayak izleri ve küçük bir yağ damlası seçiliyor.',
  },
  {
    traceId: 'trace_south_house_floor',
    title: 'Güney Evi Eşya İzi',
    zoneLabel: 'Güney Evi',
    observation:
      'Kilimin kenarındaki tahtalarda sandık ayağı sürtünmesi ve tebeşirle düşülmüş soluk bir işaret duruyor.',
  },
  {
    traceId: 'trace_north_house_floor',
    title: 'Kuzey Evi Hat Notu İzi',
    zoneLabel: 'Kuzey Evi',
    observation:
      'Giriş tahtalarında birbirine paralel üç ince çizik ve ıslanmış kurşun kablo kırıntıları görülüyor.',
  },
  {
    traceId: 'trace_west_house_floor',
    title: 'Batı Evi Eşik İzi',
    zoneLabel: 'Batı Evi',
    observation:
      'Kapı eşiğinden pencere kenarına uzanan kuru çamur ve sürtünmüş ahşap çizgileri fark ediliyor.',
  },
  {
    traceId: 'trace_lighthouse_causeway',
    title: 'Fener Geçidi Tuz İzi',
    zoneLabel: 'Deniz Feneri',
    observation:
      'Taş geçidin ortasında dalga tuzuyla karışmış ağır bot izleri ve paslanmış tel halkası parçası var.',
  },
  {
    traceId: 'trace_lighthouse_floor',
    title: 'Fener Odası Zemin İzi',
    zoneLabel: 'Deniz Feneri',
    observation:
      'Taş zeminde kayıt masasına doğru çekilmiş bir bakım sandığının izi ve ince pirinç talaşı seçiliyor.',
  },
  {
    traceId: 'trace_opening_driftwood',
    title: 'Kıyı Sürüklenme İzi',
    zoneLabel: 'Sahil Sokağı',
    observation:
      'Islak taşlarda tuzlu yosun, kırık tahta parçası ve iç kesime doğru uzanan hafif bir sürtünme izi duruyor.',
  },
  {
    traceId: 'trace_opening_wet_steps',
    title: 'Islak Adım İzleri',
    zoneLabel: 'Sahil Sokağı',
    observation:
      'Parke taşlarında sokağın güneybatı kenarına doğru aralıklı ıslak ayak izleri seçiliyor; kime ait oldukları belli değil.',
  },
  {
    traceId: 'trace_opening_porch_mud',
    title: 'Eşik Önü Çamur İzi',
    zoneLabel: 'Sahil Sokağı',
    observation:
      'Taş yolun başında ıslak tuz birikintisi ve kapı sundurmasına doğru yönelen silik bir bot izi görülüyor.',
  },
];

const ENTRY_MAP = new Map<string, FieldNotebookEntryDef>(
  FIELD_NOTEBOOK_ENTRY_DEFS.map((entry) => [entry.traceId, entry]),
);

export function getFieldNotebookEntryDef(traceId: string): FieldNotebookEntryDef | null {
  return ENTRY_MAP.get(traceId) ?? null;
}

/**
 * Selects the closest actively lantern-illuminated trace within TRACE_INSPECT_RADIUS.
 * Slightly prefers unlogged traces when two marks sit side by side (within 0.6m)
 * so logging one mark never blocks inspecting an adjacent new trace.
 */
export function selectInspectableTrace(
  candidates: readonly InspectableTraceCandidate[],
  loggedIds: ReadonlySet<string>,
  inspectRadius = TRACE_INSPECT_RADIUS,
): ActiveTraceInspectTarget | null {
  let bestUnlogged: { def: FieldNotebookEntryDef; distance: number } | null = null;
  let bestLogged: { def: FieldNotebookEntryDef; distance: number } | null = null;

  for (const cand of candidates) {
    if (!cand.illuminatedByLantern || cand.lanternActive <= 0.35) continue;
    if (!Number.isFinite(cand.distance) || cand.distance > inspectRadius) continue;

    const def = ENTRY_MAP.get(cand.traceId);
    if (!def) continue;

    if (loggedIds.has(cand.traceId)) {
      if (!bestLogged || cand.distance < bestLogged.distance) {
        bestLogged = { def, distance: cand.distance };
      }
    } else if (!bestUnlogged || cand.distance < bestUnlogged.distance) {
      bestUnlogged = { def, distance: cand.distance };
    }
  }

  if (bestUnlogged) {
    if (!bestLogged || bestUnlogged.distance <= bestLogged.distance + 0.6) {
      return {
        traceId: bestUnlogged.def.traceId,
        title: bestUnlogged.def.title,
        zoneLabel: bestUnlogged.def.zoneLabel,
        alreadyLogged: false,
      };
    }
  }

  if (bestLogged) {
    return {
      traceId: bestLogged.def.traceId,
      title: bestLogged.def.title,
      zoneLabel: bestLogged.def.zoneLabel,
      alreadyLogged: true,
    };
  }

  return null;
}

export function createEmptyFieldNotebookSnapshot(): FieldNotebookSnapshot {
  return {
    entries: [],
    loggedCount: 0,
    totalTraceCount: FIELD_NOTEBOOK_ENTRY_DEFS.length,
    activeInspectTarget: null,
    lastLoggedNotice: null,
  };
}

/**
 * Pure observation notebook state holder for Layer 1 Physical Traces.
 * Only stores factual observations inspected explicitly by the player.
 */
export class FieldNotebook {
  private readonly loggedOrder: string[] = [];
  private readonly loggedSet = new Set<string>();

  public isLogged(traceId: string): boolean {
    return this.loggedSet.has(traceId);
  }

  public getLoggedIds(): string[] {
    return [...this.loggedOrder];
  }

  public getLoggedIdSet(): ReadonlySet<string> {
    return this.loggedSet;
  }

  public hydrateLoggedIds(ids: Iterable<string>): void {
    this.loggedOrder.length = 0;
    this.loggedSet.clear();
    for (const id of ids) {
      if (ENTRY_MAP.has(id) && !this.loggedSet.has(id)) {
        this.loggedSet.add(id);
        this.loggedOrder.push(id);
      }
    }
  }

  public recordInspection(traceId: string): { added: boolean; entry: FieldNotebookEntryDef | null } {
    const entry = ENTRY_MAP.get(traceId) ?? null;
    if (!entry) {
      return { added: false, entry: null };
    }
    if (this.loggedSet.has(traceId)) {
      return { added: false, entry };
    }
    this.loggedSet.add(traceId);
    this.loggedOrder.push(traceId);
    return { added: true, entry };
  }

  public getLoggedEntries(): FieldNotebookEntryDef[] {
    const entries: FieldNotebookEntryDef[] = [];
    for (const id of this.loggedOrder) {
      const def = ENTRY_MAP.get(id);
      if (def) entries.push(def);
    }
    return entries;
  }

  public toSnapshot(
    activeInspectTarget: ActiveTraceInspectTarget | null,
    lastLoggedNotice: NotebookLoggedNotice | null,
  ): FieldNotebookSnapshot {
    const entries = this.getLoggedEntries();
    return {
      entries,
      loggedCount: entries.length,
      totalTraceCount: FIELD_NOTEBOOK_ENTRY_DEFS.length,
      activeInspectTarget,
      lastLoggedNotice,
    };
  }

  public reset(): void {
    this.loggedOrder.length = 0;
    this.loggedSet.clear();
  }
}
