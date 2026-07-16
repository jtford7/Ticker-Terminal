// S&P 500 constituents with sector classification, sourced from a
// community-maintained public dataset (github.com/datasets/s-and-p-500-companies)
// as of 2026-07-16. GICS sectors are mapped to the
// Morningstar-style sector names Finnhub itself uses in profile2.finnhubIndustry
// groupings, so "top N by sector" can filter this same list.
//
// This is a point-in-time snapshot, not a live feed -- S&P 500 membership and
// GICS sector assignments do change periodically (additions/removals/reclassifications).

export const SP500_SECTORS = [
  'Technology',
  'Financial Services',
  'Industrials',
  'Communication Services',
  'Consumer Cyclical',
  'Healthcare',
  'Energy',
  'Consumer Defensive',
  'Basic Materials',
  'Real Estate',
  'Utilities',
];

export const SP500_COMPANIES = [
  {
    "ticker": "MMM",
    "name": "3M",
    "sector": "Industrials"
  },
  {
    "ticker": "AOS",
    "name": "A. O. Smith",
    "sector": "Industrials"
  },
  {
    "ticker": "ABT",
    "name": "Abbott Laboratories",
    "sector": "Healthcare"
  },
  {
    "ticker": "ABBV",
    "name": "AbbVie",
    "sector": "Healthcare"
  },
  {
    "ticker": "ACN",
    "name": "Accenture",
    "sector": "Technology"
  },
  {
    "ticker": "ADBE",
    "name": "Adobe Inc.",
    "sector": "Technology"
  },
  {
    "ticker": "AMD",
    "name": "Advanced Micro Devices",
    "sector": "Technology"
  },
  {
    "ticker": "AES",
    "name": "AES Corporation",
    "sector": "Utilities"
  },
  {
    "ticker": "AFL",
    "name": "Aflac",
    "sector": "Financial Services"
  },
  {
    "ticker": "A",
    "name": "Agilent Technologies",
    "sector": "Healthcare"
  },
  {
    "ticker": "APD",
    "name": "Air Products",
    "sector": "Basic Materials"
  },
  {
    "ticker": "ABNB",
    "name": "Airbnb",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "AKAM",
    "name": "Akamai Technologies",
    "sector": "Technology"
  },
  {
    "ticker": "ALB",
    "name": "Albemarle Corporation",
    "sector": "Basic Materials"
  },
  {
    "ticker": "ARE",
    "name": "Alexandria Real Estate Equities",
    "sector": "Real Estate"
  },
  {
    "ticker": "ALGN",
    "name": "Align Technology",
    "sector": "Healthcare"
  },
  {
    "ticker": "ALLE",
    "name": "Allegion",
    "sector": "Industrials"
  },
  {
    "ticker": "LNT",
    "name": "Alliant Energy",
    "sector": "Utilities"
  },
  {
    "ticker": "ALL",
    "name": "Allstate",
    "sector": "Financial Services"
  },
  {
    "ticker": "GOOGL",
    "name": "Alphabet Inc. (Class A)",
    "sector": "Communication Services"
  },
  {
    "ticker": "GOOG",
    "name": "Alphabet Inc. (Class C)",
    "sector": "Communication Services"
  },
  {
    "ticker": "MO",
    "name": "Altria",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "AMZN",
    "name": "Amazon",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "AMCR",
    "name": "Amcor",
    "sector": "Basic Materials"
  },
  {
    "ticker": "AEE",
    "name": "Ameren",
    "sector": "Utilities"
  },
  {
    "ticker": "AEP",
    "name": "American Electric Power",
    "sector": "Utilities"
  },
  {
    "ticker": "AXP",
    "name": "American Express",
    "sector": "Financial Services"
  },
  {
    "ticker": "AIG",
    "name": "American International Group",
    "sector": "Financial Services"
  },
  {
    "ticker": "AMT",
    "name": "American Tower",
    "sector": "Real Estate"
  },
  {
    "ticker": "AWK",
    "name": "American Water Works",
    "sector": "Utilities"
  },
  {
    "ticker": "AMP",
    "name": "Ameriprise Financial",
    "sector": "Financial Services"
  },
  {
    "ticker": "AME",
    "name": "Ametek",
    "sector": "Industrials"
  },
  {
    "ticker": "AMGN",
    "name": "Amgen",
    "sector": "Healthcare"
  },
  {
    "ticker": "APH",
    "name": "Amphenol",
    "sector": "Technology"
  },
  {
    "ticker": "ADI",
    "name": "Analog Devices",
    "sector": "Technology"
  },
  {
    "ticker": "AON",
    "name": "Aon plc",
    "sector": "Financial Services"
  },
  {
    "ticker": "APA",
    "name": "APA Corporation",
    "sector": "Energy"
  },
  {
    "ticker": "APO",
    "name": "Apollo Global Management",
    "sector": "Financial Services"
  },
  {
    "ticker": "AAPL",
    "name": "Apple Inc.",
    "sector": "Technology"
  },
  {
    "ticker": "AMAT",
    "name": "Applied Materials",
    "sector": "Technology"
  },
  {
    "ticker": "APP",
    "name": "AppLovin",
    "sector": "Technology"
  },
  {
    "ticker": "APTV",
    "name": "Aptiv",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "ACGL",
    "name": "Arch Capital Group",
    "sector": "Financial Services"
  },
  {
    "ticker": "ADM",
    "name": "Archer Daniels Midland",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "ARES",
    "name": "Ares Management",
    "sector": "Financial Services"
  },
  {
    "ticker": "ANET",
    "name": "Arista Networks",
    "sector": "Technology"
  },
  {
    "ticker": "AJG",
    "name": "Arthur J. Gallagher & Co.",
    "sector": "Financial Services"
  },
  {
    "ticker": "AIZ",
    "name": "Assurant",
    "sector": "Financial Services"
  },
  {
    "ticker": "T",
    "name": "AT&T",
    "sector": "Communication Services"
  },
  {
    "ticker": "ATO",
    "name": "Atmos Energy",
    "sector": "Utilities"
  },
  {
    "ticker": "ADSK",
    "name": "Autodesk",
    "sector": "Technology"
  },
  {
    "ticker": "ADP",
    "name": "Automatic Data Processing",
    "sector": "Industrials"
  },
  {
    "ticker": "AZO",
    "name": "AutoZone",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "AVB",
    "name": "AvalonBay Communities",
    "sector": "Real Estate"
  },
  {
    "ticker": "AVY",
    "name": "Avery Dennison",
    "sector": "Basic Materials"
  },
  {
    "ticker": "AXON",
    "name": "Axon Enterprise",
    "sector": "Industrials"
  },
  {
    "ticker": "BKR",
    "name": "Baker Hughes",
    "sector": "Energy"
  },
  {
    "ticker": "BALL",
    "name": "Ball Corporation",
    "sector": "Basic Materials"
  },
  {
    "ticker": "BAC",
    "name": "Bank of America",
    "sector": "Financial Services"
  },
  {
    "ticker": "BAX",
    "name": "Baxter International",
    "sector": "Healthcare"
  },
  {
    "ticker": "BDX",
    "name": "Becton Dickinson",
    "sector": "Healthcare"
  },
  {
    "ticker": "BRK.B",
    "name": "Berkshire Hathaway",
    "sector": "Financial Services"
  },
  {
    "ticker": "BBY",
    "name": "Best Buy",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "TECH",
    "name": "Bio-Techne",
    "sector": "Healthcare"
  },
  {
    "ticker": "BIIB",
    "name": "Biogen",
    "sector": "Healthcare"
  },
  {
    "ticker": "BLK",
    "name": "BlackRock",
    "sector": "Financial Services"
  },
  {
    "ticker": "BX",
    "name": "Blackstone Inc.",
    "sector": "Financial Services"
  },
  {
    "ticker": "XYZ",
    "name": "Block, Inc.",
    "sector": "Financial Services"
  },
  {
    "ticker": "BNY",
    "name": "BNY Mellon",
    "sector": "Financial Services"
  },
  {
    "ticker": "BA",
    "name": "Boeing",
    "sector": "Industrials"
  },
  {
    "ticker": "BKNG",
    "name": "Booking Holdings",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "BSX",
    "name": "Boston Scientific",
    "sector": "Healthcare"
  },
  {
    "ticker": "BMY",
    "name": "Bristol Myers Squibb",
    "sector": "Healthcare"
  },
  {
    "ticker": "AVGO",
    "name": "Broadcom",
    "sector": "Technology"
  },
  {
    "ticker": "BR",
    "name": "Broadridge Financial Solutions",
    "sector": "Industrials"
  },
  {
    "ticker": "BRO",
    "name": "Brown & Brown",
    "sector": "Financial Services"
  },
  {
    "ticker": "BF.B",
    "name": "Brown–Forman",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "BLDR",
    "name": "Builders FirstSource",
    "sector": "Industrials"
  },
  {
    "ticker": "BG",
    "name": "Bunge Global",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "BXP",
    "name": "BXP, Inc.",
    "sector": "Real Estate"
  },
  {
    "ticker": "CHRW",
    "name": "C.H. Robinson",
    "sector": "Industrials"
  },
  {
    "ticker": "CDNS",
    "name": "Cadence Design Systems",
    "sector": "Technology"
  },
  {
    "ticker": "CPT",
    "name": "Camden Property Trust",
    "sector": "Real Estate"
  },
  {
    "ticker": "COF",
    "name": "Capital One",
    "sector": "Financial Services"
  },
  {
    "ticker": "CAH",
    "name": "Cardinal Health",
    "sector": "Healthcare"
  },
  {
    "ticker": "CCL",
    "name": "Carnival Corporation",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "CARR",
    "name": "Carrier Global",
    "sector": "Industrials"
  },
  {
    "ticker": "CVNA",
    "name": "Carvana",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "CASY",
    "name": "Casey's",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "CAT",
    "name": "Caterpillar Inc.",
    "sector": "Industrials"
  },
  {
    "ticker": "CBOE",
    "name": "Cboe Global Markets",
    "sector": "Financial Services"
  },
  {
    "ticker": "CBRE",
    "name": "CBRE Group",
    "sector": "Real Estate"
  },
  {
    "ticker": "CDW",
    "name": "CDW Corporation",
    "sector": "Technology"
  },
  {
    "ticker": "COR",
    "name": "Cencora",
    "sector": "Healthcare"
  },
  {
    "ticker": "CNC",
    "name": "Centene Corporation",
    "sector": "Healthcare"
  },
  {
    "ticker": "CNP",
    "name": "CenterPoint Energy",
    "sector": "Utilities"
  },
  {
    "ticker": "CF",
    "name": "CF Industries",
    "sector": "Basic Materials"
  },
  {
    "ticker": "CRL",
    "name": "Charles River Laboratories",
    "sector": "Healthcare"
  },
  {
    "ticker": "SCHW",
    "name": "Charles Schwab Corporation",
    "sector": "Financial Services"
  },
  {
    "ticker": "CHTR",
    "name": "Charter Communications",
    "sector": "Communication Services"
  },
  {
    "ticker": "CVX",
    "name": "Chevron Corporation",
    "sector": "Energy"
  },
  {
    "ticker": "CMG",
    "name": "Chipotle Mexican Grill",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "CB",
    "name": "Chubb Limited",
    "sector": "Financial Services"
  },
  {
    "ticker": "CHD",
    "name": "Church & Dwight",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "CIEN",
    "name": "Ciena",
    "sector": "Technology"
  },
  {
    "ticker": "CI",
    "name": "Cigna",
    "sector": "Healthcare"
  },
  {
    "ticker": "CINF",
    "name": "Cincinnati Financial",
    "sector": "Financial Services"
  },
  {
    "ticker": "CTAS",
    "name": "Cintas",
    "sector": "Industrials"
  },
  {
    "ticker": "CSCO",
    "name": "Cisco",
    "sector": "Technology"
  },
  {
    "ticker": "C",
    "name": "Citigroup",
    "sector": "Financial Services"
  },
  {
    "ticker": "CFG",
    "name": "Citizens Financial Group",
    "sector": "Financial Services"
  },
  {
    "ticker": "CLX",
    "name": "Clorox",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "CME",
    "name": "CME Group",
    "sector": "Financial Services"
  },
  {
    "ticker": "CMS",
    "name": "CMS Energy",
    "sector": "Utilities"
  },
  {
    "ticker": "KO",
    "name": "Coca-Cola Company (The)",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "CTSH",
    "name": "Cognizant",
    "sector": "Technology"
  },
  {
    "ticker": "COHR",
    "name": "Coherent Corp.",
    "sector": "Technology"
  },
  {
    "ticker": "COIN",
    "name": "Coinbase",
    "sector": "Financial Services"
  },
  {
    "ticker": "CL",
    "name": "Colgate-Palmolive",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "CMCSA",
    "name": "Comcast",
    "sector": "Communication Services"
  },
  {
    "ticker": "FIX",
    "name": "Comfort Systems USA",
    "sector": "Industrials"
  },
  {
    "ticker": "COP",
    "name": "ConocoPhillips",
    "sector": "Energy"
  },
  {
    "ticker": "ED",
    "name": "Consolidated Edison",
    "sector": "Utilities"
  },
  {
    "ticker": "STZ",
    "name": "Constellation Brands",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "CEG",
    "name": "Constellation Energy",
    "sector": "Utilities"
  },
  {
    "ticker": "COO",
    "name": "Cooper Companies (The)",
    "sector": "Healthcare"
  },
  {
    "ticker": "CPRT",
    "name": "Copart",
    "sector": "Industrials"
  },
  {
    "ticker": "GLW",
    "name": "Corning Inc.",
    "sector": "Technology"
  },
  {
    "ticker": "CPAY",
    "name": "Corpay",
    "sector": "Financial Services"
  },
  {
    "ticker": "CTVA",
    "name": "Corteva",
    "sector": "Basic Materials"
  },
  {
    "ticker": "CSGP",
    "name": "CoStar Group",
    "sector": "Real Estate"
  },
  {
    "ticker": "COST",
    "name": "Costco",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "CRH",
    "name": "CRH plc",
    "sector": "Basic Materials"
  },
  {
    "ticker": "CRWD",
    "name": "CrowdStrike",
    "sector": "Technology"
  },
  {
    "ticker": "CCI",
    "name": "Crown Castle",
    "sector": "Real Estate"
  },
  {
    "ticker": "CSX",
    "name": "CSX Corporation",
    "sector": "Industrials"
  },
  {
    "ticker": "CMI",
    "name": "Cummins",
    "sector": "Industrials"
  },
  {
    "ticker": "CVS",
    "name": "CVS Health",
    "sector": "Healthcare"
  },
  {
    "ticker": "DHR",
    "name": "Danaher Corporation",
    "sector": "Healthcare"
  },
  {
    "ticker": "DRI",
    "name": "Darden Restaurants",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "DDOG",
    "name": "Datadog",
    "sector": "Technology"
  },
  {
    "ticker": "DVA",
    "name": "DaVita",
    "sector": "Healthcare"
  },
  {
    "ticker": "DECK",
    "name": "Deckers Brands",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "DE",
    "name": "Deere & Company",
    "sector": "Industrials"
  },
  {
    "ticker": "DELL",
    "name": "Dell Technologies",
    "sector": "Technology"
  },
  {
    "ticker": "DAL",
    "name": "Delta Air Lines",
    "sector": "Industrials"
  },
  {
    "ticker": "DVN",
    "name": "Devon Energy",
    "sector": "Energy"
  },
  {
    "ticker": "DXCM",
    "name": "Dexcom",
    "sector": "Healthcare"
  },
  {
    "ticker": "FANG",
    "name": "Diamondback Energy",
    "sector": "Energy"
  },
  {
    "ticker": "DLR",
    "name": "Digital Realty",
    "sector": "Real Estate"
  },
  {
    "ticker": "DG",
    "name": "Dollar General",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "DLTR",
    "name": "Dollar Tree",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "D",
    "name": "Dominion Energy",
    "sector": "Utilities"
  },
  {
    "ticker": "DPZ",
    "name": "Domino's",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "DASH",
    "name": "DoorDash",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "DOV",
    "name": "Dover Corporation",
    "sector": "Industrials"
  },
  {
    "ticker": "DOW",
    "name": "Dow Inc.",
    "sector": "Basic Materials"
  },
  {
    "ticker": "DHI",
    "name": "D. R. Horton",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "DTE",
    "name": "DTE Energy",
    "sector": "Utilities"
  },
  {
    "ticker": "DUK",
    "name": "Duke Energy",
    "sector": "Utilities"
  },
  {
    "ticker": "DD",
    "name": "DuPont",
    "sector": "Basic Materials"
  },
  {
    "ticker": "ETN",
    "name": "Eaton Corporation",
    "sector": "Industrials"
  },
  {
    "ticker": "EBAY",
    "name": "eBay Inc.",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "ECHO",
    "name": "EchoStar",
    "sector": "Communication Services"
  },
  {
    "ticker": "ECL",
    "name": "Ecolab",
    "sector": "Basic Materials"
  },
  {
    "ticker": "EIX",
    "name": "Edison International",
    "sector": "Utilities"
  },
  {
    "ticker": "EW",
    "name": "Edwards Lifesciences",
    "sector": "Healthcare"
  },
  {
    "ticker": "EA",
    "name": "Electronic Arts",
    "sector": "Communication Services"
  },
  {
    "ticker": "ELV",
    "name": "Elevance Health",
    "sector": "Healthcare"
  },
  {
    "ticker": "EME",
    "name": "Emcor",
    "sector": "Industrials"
  },
  {
    "ticker": "EMR",
    "name": "Emerson Electric",
    "sector": "Industrials"
  },
  {
    "ticker": "ETR",
    "name": "Entergy",
    "sector": "Utilities"
  },
  {
    "ticker": "EOG",
    "name": "EOG Resources",
    "sector": "Energy"
  },
  {
    "ticker": "EQT",
    "name": "EQT Corporation",
    "sector": "Energy"
  },
  {
    "ticker": "EFX",
    "name": "Equifax",
    "sector": "Industrials"
  },
  {
    "ticker": "EQIX",
    "name": "Equinix",
    "sector": "Real Estate"
  },
  {
    "ticker": "EQR",
    "name": "Equity Residential",
    "sector": "Real Estate"
  },
  {
    "ticker": "ERIE",
    "name": "Erie Indemnity",
    "sector": "Financial Services"
  },
  {
    "ticker": "ESS",
    "name": "Essex Property Trust",
    "sector": "Real Estate"
  },
  {
    "ticker": "EL",
    "name": "Estée Lauder Companies (The)",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "EG",
    "name": "Everest Group",
    "sector": "Financial Services"
  },
  {
    "ticker": "EVRG",
    "name": "Evergy",
    "sector": "Utilities"
  },
  {
    "ticker": "ES",
    "name": "Eversource Energy",
    "sector": "Utilities"
  },
  {
    "ticker": "EXC",
    "name": "Exelon",
    "sector": "Utilities"
  },
  {
    "ticker": "EXE",
    "name": "Expand Energy",
    "sector": "Energy"
  },
  {
    "ticker": "EXPE",
    "name": "Expedia Group",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "EXPD",
    "name": "Expeditors International",
    "sector": "Industrials"
  },
  {
    "ticker": "EXR",
    "name": "Extra Space Storage",
    "sector": "Real Estate"
  },
  {
    "ticker": "XOM",
    "name": "ExxonMobil",
    "sector": "Energy"
  },
  {
    "ticker": "FFIV",
    "name": "F5, Inc.",
    "sector": "Technology"
  },
  {
    "ticker": "FDS",
    "name": "FactSet",
    "sector": "Financial Services"
  },
  {
    "ticker": "FICO",
    "name": "Fair Isaac",
    "sector": "Technology"
  },
  {
    "ticker": "FAST",
    "name": "Fastenal",
    "sector": "Industrials"
  },
  {
    "ticker": "FRT",
    "name": "Federal Realty Investment Trust",
    "sector": "Real Estate"
  },
  {
    "ticker": "FDX",
    "name": "FedEx",
    "sector": "Industrials"
  },
  {
    "ticker": "FDXF",
    "name": "FedEx Freight",
    "sector": "Industrials"
  },
  {
    "ticker": "FIS",
    "name": "Fidelity National Information Services",
    "sector": "Financial Services"
  },
  {
    "ticker": "FITB",
    "name": "Fifth Third Bancorp",
    "sector": "Financial Services"
  },
  {
    "ticker": "FSLR",
    "name": "First Solar",
    "sector": "Technology"
  },
  {
    "ticker": "FE",
    "name": "FirstEnergy",
    "sector": "Utilities"
  },
  {
    "ticker": "FISV",
    "name": "Fiserv",
    "sector": "Financial Services"
  },
  {
    "ticker": "FLEX",
    "name": "Flex Ltd.",
    "sector": "Technology"
  },
  {
    "ticker": "F",
    "name": "Ford Motor Company",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "FTNT",
    "name": "Fortinet",
    "sector": "Technology"
  },
  {
    "ticker": "FTV",
    "name": "Fortive",
    "sector": "Industrials"
  },
  {
    "ticker": "FOXA",
    "name": "Fox Corporation (Class A)",
    "sector": "Communication Services"
  },
  {
    "ticker": "FOX",
    "name": "Fox Corporation (Class B)",
    "sector": "Communication Services"
  },
  {
    "ticker": "BEN",
    "name": "Franklin Resources",
    "sector": "Financial Services"
  },
  {
    "ticker": "FCX",
    "name": "Freeport-McMoRan",
    "sector": "Basic Materials"
  },
  {
    "ticker": "GRMN",
    "name": "Garmin",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "IT",
    "name": "Gartner",
    "sector": "Technology"
  },
  {
    "ticker": "GE",
    "name": "GE Aerospace",
    "sector": "Industrials"
  },
  {
    "ticker": "GEHC",
    "name": "GE HealthCare",
    "sector": "Healthcare"
  },
  {
    "ticker": "GEV",
    "name": "GE Vernova",
    "sector": "Industrials"
  },
  {
    "ticker": "GEN",
    "name": "Gen Digital",
    "sector": "Technology"
  },
  {
    "ticker": "GNRC",
    "name": "Generac",
    "sector": "Industrials"
  },
  {
    "ticker": "GD",
    "name": "General Dynamics",
    "sector": "Industrials"
  },
  {
    "ticker": "GIS",
    "name": "General Mills",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "GM",
    "name": "General Motors",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "GPC",
    "name": "Genuine Parts Company",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "GILD",
    "name": "Gilead Sciences",
    "sector": "Healthcare"
  },
  {
    "ticker": "GPN",
    "name": "Global Payments",
    "sector": "Financial Services"
  },
  {
    "ticker": "GL",
    "name": "Globe Life",
    "sector": "Financial Services"
  },
  {
    "ticker": "GDDY",
    "name": "GoDaddy",
    "sector": "Technology"
  },
  {
    "ticker": "GS",
    "name": "Goldman Sachs",
    "sector": "Financial Services"
  },
  {
    "ticker": "HAL",
    "name": "Halliburton",
    "sector": "Energy"
  },
  {
    "ticker": "HIG",
    "name": "Hartford (The)",
    "sector": "Financial Services"
  },
  {
    "ticker": "HAS",
    "name": "Hasbro",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "HCA",
    "name": "HCA Healthcare",
    "sector": "Healthcare"
  },
  {
    "ticker": "DOC",
    "name": "Healthpeak Properties",
    "sector": "Real Estate"
  },
  {
    "ticker": "HSIC",
    "name": "Henry Schein",
    "sector": "Healthcare"
  },
  {
    "ticker": "HSY",
    "name": "Hershey Company (The)",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "HPE",
    "name": "Hewlett Packard Enterprise",
    "sector": "Technology"
  },
  {
    "ticker": "HLT",
    "name": "Hilton Worldwide",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "HD",
    "name": "Home Depot (The)",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "HONA",
    "name": "Honeywell Aerospace",
    "sector": "Industrials"
  },
  {
    "ticker": "HON",
    "name": "Honeywell Technologies",
    "sector": "Industrials"
  },
  {
    "ticker": "HRL",
    "name": "Hormel Foods",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "HST",
    "name": "Host Hotels & Resorts",
    "sector": "Real Estate"
  },
  {
    "ticker": "HWM",
    "name": "Howmet Aerospace",
    "sector": "Industrials"
  },
  {
    "ticker": "HPQ",
    "name": "HP Inc.",
    "sector": "Technology"
  },
  {
    "ticker": "HUBB",
    "name": "Hubbell Incorporated",
    "sector": "Industrials"
  },
  {
    "ticker": "HUM",
    "name": "Humana",
    "sector": "Healthcare"
  },
  {
    "ticker": "HBAN",
    "name": "Huntington Bancshares",
    "sector": "Financial Services"
  },
  {
    "ticker": "HII",
    "name": "Huntington Ingalls Industries",
    "sector": "Industrials"
  },
  {
    "ticker": "IBM",
    "name": "IBM",
    "sector": "Technology"
  },
  {
    "ticker": "IEX",
    "name": "IDEX Corporation",
    "sector": "Industrials"
  },
  {
    "ticker": "IDXX",
    "name": "Idexx Laboratories",
    "sector": "Healthcare"
  },
  {
    "ticker": "ITW",
    "name": "Illinois Tool Works",
    "sector": "Industrials"
  },
  {
    "ticker": "INCY",
    "name": "Incyte",
    "sector": "Healthcare"
  },
  {
    "ticker": "IR",
    "name": "Ingersoll Rand",
    "sector": "Industrials"
  },
  {
    "ticker": "PODD",
    "name": "Insulet Corporation",
    "sector": "Healthcare"
  },
  {
    "ticker": "INTC",
    "name": "Intel",
    "sector": "Technology"
  },
  {
    "ticker": "IBKR",
    "name": "Interactive Brokers",
    "sector": "Financial Services"
  },
  {
    "ticker": "ICE",
    "name": "Intercontinental Exchange",
    "sector": "Financial Services"
  },
  {
    "ticker": "IFF",
    "name": "International Flavors & Fragrances",
    "sector": "Basic Materials"
  },
  {
    "ticker": "IP",
    "name": "International Paper",
    "sector": "Basic Materials"
  },
  {
    "ticker": "INTU",
    "name": "Intuit",
    "sector": "Technology"
  },
  {
    "ticker": "ISRG",
    "name": "Intuitive Surgical",
    "sector": "Healthcare"
  },
  {
    "ticker": "IVZ",
    "name": "Invesco",
    "sector": "Financial Services"
  },
  {
    "ticker": "INVH",
    "name": "Invitation Homes",
    "sector": "Real Estate"
  },
  {
    "ticker": "IQV",
    "name": "IQVIA",
    "sector": "Healthcare"
  },
  {
    "ticker": "IRM",
    "name": "Iron Mountain",
    "sector": "Real Estate"
  },
  {
    "ticker": "JBHT",
    "name": "J.B. Hunt",
    "sector": "Industrials"
  },
  {
    "ticker": "JBL",
    "name": "Jabil",
    "sector": "Technology"
  },
  {
    "ticker": "JKHY",
    "name": "Jack Henry & Associates",
    "sector": "Financial Services"
  },
  {
    "ticker": "J",
    "name": "Jacobs Solutions",
    "sector": "Industrials"
  },
  {
    "ticker": "JNJ",
    "name": "Johnson & Johnson",
    "sector": "Healthcare"
  },
  {
    "ticker": "JCI",
    "name": "Johnson Controls",
    "sector": "Industrials"
  },
  {
    "ticker": "JPM",
    "name": "JPMorgan Chase",
    "sector": "Financial Services"
  },
  {
    "ticker": "KVUE",
    "name": "Kenvue",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "KDP",
    "name": "Keurig Dr Pepper",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "KEY",
    "name": "KeyCorp",
    "sector": "Financial Services"
  },
  {
    "ticker": "KEYS",
    "name": "Keysight Technologies",
    "sector": "Technology"
  },
  {
    "ticker": "KMB",
    "name": "Kimberly-Clark",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "KIM",
    "name": "Kimco Realty",
    "sector": "Real Estate"
  },
  {
    "ticker": "KMI",
    "name": "Kinder Morgan",
    "sector": "Energy"
  },
  {
    "ticker": "KKR",
    "name": "KKR & Co.",
    "sector": "Financial Services"
  },
  {
    "ticker": "KLAC",
    "name": "KLA Corporation",
    "sector": "Technology"
  },
  {
    "ticker": "KHC",
    "name": "Kraft Heinz",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "KR",
    "name": "Kroger",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "LHX",
    "name": "L3Harris",
    "sector": "Industrials"
  },
  {
    "ticker": "LH",
    "name": "Labcorp",
    "sector": "Healthcare"
  },
  {
    "ticker": "LRCX",
    "name": "Lam Research",
    "sector": "Technology"
  },
  {
    "ticker": "LVS",
    "name": "Las Vegas Sands",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "LDOS",
    "name": "Leidos",
    "sector": "Industrials"
  },
  {
    "ticker": "LEN",
    "name": "Lennar",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "LII",
    "name": "Lennox International",
    "sector": "Industrials"
  },
  {
    "ticker": "LLY",
    "name": "Lilly (Eli)",
    "sector": "Healthcare"
  },
  {
    "ticker": "LIN",
    "name": "Linde plc",
    "sector": "Basic Materials"
  },
  {
    "ticker": "LYV",
    "name": "Live Nation Entertainment",
    "sector": "Communication Services"
  },
  {
    "ticker": "LMT",
    "name": "Lockheed Martin",
    "sector": "Industrials"
  },
  {
    "ticker": "L",
    "name": "Loews Corporation",
    "sector": "Financial Services"
  },
  {
    "ticker": "LOW",
    "name": "Lowe's",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "LULU",
    "name": "Lululemon Athletica",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "LITE",
    "name": "Lumentum",
    "sector": "Technology"
  },
  {
    "ticker": "LYB",
    "name": "LyondellBasell",
    "sector": "Basic Materials"
  },
  {
    "ticker": "MTB",
    "name": "M&T Bank",
    "sector": "Financial Services"
  },
  {
    "ticker": "MPC",
    "name": "Marathon Petroleum",
    "sector": "Energy"
  },
  {
    "ticker": "MAR",
    "name": "Marriott International",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "MRSH",
    "name": "Marsh McLennan",
    "sector": "Financial Services"
  },
  {
    "ticker": "MLM",
    "name": "Martin Marietta Materials",
    "sector": "Basic Materials"
  },
  {
    "ticker": "MRVL",
    "name": "Marvell Technology",
    "sector": "Technology"
  },
  {
    "ticker": "MAS",
    "name": "Masco",
    "sector": "Industrials"
  },
  {
    "ticker": "MA",
    "name": "Mastercard",
    "sector": "Financial Services"
  },
  {
    "ticker": "MKC",
    "name": "McCormick & Company",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "MCD",
    "name": "McDonald's",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "MCK",
    "name": "McKesson Corporation",
    "sector": "Healthcare"
  },
  {
    "ticker": "MDT",
    "name": "Medtronic",
    "sector": "Healthcare"
  },
  {
    "ticker": "MRK",
    "name": "Merck & Co.",
    "sector": "Healthcare"
  },
  {
    "ticker": "META",
    "name": "Meta Platforms",
    "sector": "Communication Services"
  },
  {
    "ticker": "MET",
    "name": "MetLife",
    "sector": "Financial Services"
  },
  {
    "ticker": "MTD",
    "name": "Mettler Toledo",
    "sector": "Healthcare"
  },
  {
    "ticker": "MGM",
    "name": "MGM Resorts",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "MCHP",
    "name": "Microchip Technology",
    "sector": "Technology"
  },
  {
    "ticker": "MU",
    "name": "Micron Technology",
    "sector": "Technology"
  },
  {
    "ticker": "MSFT",
    "name": "Microsoft",
    "sector": "Technology"
  },
  {
    "ticker": "MAA",
    "name": "Mid-America Apartment Communities",
    "sector": "Real Estate"
  },
  {
    "ticker": "MRNA",
    "name": "Moderna",
    "sector": "Healthcare"
  },
  {
    "ticker": "TAP",
    "name": "Molson Coors Beverage Company",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "MDLZ",
    "name": "Mondelez International",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "MPWR",
    "name": "Monolithic Power Systems",
    "sector": "Technology"
  },
  {
    "ticker": "MNST",
    "name": "Monster Beverage",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "MCO",
    "name": "Moody's Corporation",
    "sector": "Financial Services"
  },
  {
    "ticker": "MS",
    "name": "Morgan Stanley",
    "sector": "Financial Services"
  },
  {
    "ticker": "MOS",
    "name": "Mosaic Company (The)",
    "sector": "Basic Materials"
  },
  {
    "ticker": "MSI",
    "name": "Motorola Solutions",
    "sector": "Technology"
  },
  {
    "ticker": "MSCI",
    "name": "MSCI Inc.",
    "sector": "Financial Services"
  },
  {
    "ticker": "NDAQ",
    "name": "Nasdaq, Inc.",
    "sector": "Financial Services"
  },
  {
    "ticker": "NTAP",
    "name": "NetApp",
    "sector": "Technology"
  },
  {
    "ticker": "NFLX",
    "name": "Netflix",
    "sector": "Communication Services"
  },
  {
    "ticker": "NEM",
    "name": "Newmont",
    "sector": "Basic Materials"
  },
  {
    "ticker": "NWSA",
    "name": "News Corp (Class A)",
    "sector": "Communication Services"
  },
  {
    "ticker": "NWS",
    "name": "News Corp (Class B)",
    "sector": "Communication Services"
  },
  {
    "ticker": "NEE",
    "name": "NextEra Energy",
    "sector": "Utilities"
  },
  {
    "ticker": "NKE",
    "name": "Nike, Inc.",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "NI",
    "name": "NiSource",
    "sector": "Utilities"
  },
  {
    "ticker": "NDSN",
    "name": "Nordson Corporation",
    "sector": "Industrials"
  },
  {
    "ticker": "NSC",
    "name": "Norfolk Southern",
    "sector": "Industrials"
  },
  {
    "ticker": "NTRS",
    "name": "Northern Trust",
    "sector": "Financial Services"
  },
  {
    "ticker": "NOC",
    "name": "Northrop Grumman",
    "sector": "Industrials"
  },
  {
    "ticker": "NCLH",
    "name": "Norwegian Cruise Line Holdings",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "NRG",
    "name": "NRG Energy",
    "sector": "Utilities"
  },
  {
    "ticker": "NUE",
    "name": "Nucor",
    "sector": "Basic Materials"
  },
  {
    "ticker": "NVDA",
    "name": "Nvidia",
    "sector": "Technology"
  },
  {
    "ticker": "NVR",
    "name": "NVR, Inc.",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "NXPI",
    "name": "NXP Semiconductors",
    "sector": "Technology"
  },
  {
    "ticker": "ORLY",
    "name": "O’Reilly Automotive",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "OXY",
    "name": "Occidental Petroleum",
    "sector": "Energy"
  },
  {
    "ticker": "ODFL",
    "name": "Old Dominion",
    "sector": "Industrials"
  },
  {
    "ticker": "OMC",
    "name": "Omnicom Group",
    "sector": "Communication Services"
  },
  {
    "ticker": "ON",
    "name": "ON Semiconductor",
    "sector": "Technology"
  },
  {
    "ticker": "OKE",
    "name": "Oneok",
    "sector": "Energy"
  },
  {
    "ticker": "ORCL",
    "name": "Oracle Corporation",
    "sector": "Technology"
  },
  {
    "ticker": "OTIS",
    "name": "Otis Worldwide",
    "sector": "Industrials"
  },
  {
    "ticker": "PCAR",
    "name": "Paccar",
    "sector": "Industrials"
  },
  {
    "ticker": "PKG",
    "name": "Packaging Corporation of America",
    "sector": "Basic Materials"
  },
  {
    "ticker": "PLTR",
    "name": "Palantir Technologies",
    "sector": "Technology"
  },
  {
    "ticker": "PANW",
    "name": "Palo Alto Networks",
    "sector": "Technology"
  },
  {
    "ticker": "PSKY",
    "name": "Paramount Skydance Corporation",
    "sector": "Communication Services"
  },
  {
    "ticker": "PH",
    "name": "Parker Hannifin",
    "sector": "Industrials"
  },
  {
    "ticker": "PAYX",
    "name": "Paychex",
    "sector": "Industrials"
  },
  {
    "ticker": "PYPL",
    "name": "PayPal",
    "sector": "Financial Services"
  },
  {
    "ticker": "PNR",
    "name": "Pentair",
    "sector": "Industrials"
  },
  {
    "ticker": "PEP",
    "name": "PepsiCo",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "PFE",
    "name": "Pfizer",
    "sector": "Healthcare"
  },
  {
    "ticker": "PCG",
    "name": "PG&E Corporation",
    "sector": "Utilities"
  },
  {
    "ticker": "PM",
    "name": "Philip Morris International",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "PSX",
    "name": "Phillips 66",
    "sector": "Energy"
  },
  {
    "ticker": "PNW",
    "name": "Pinnacle West Capital",
    "sector": "Utilities"
  },
  {
    "ticker": "PNC",
    "name": "PNC Financial Services",
    "sector": "Financial Services"
  },
  {
    "ticker": "PPG",
    "name": "PPG Industries",
    "sector": "Basic Materials"
  },
  {
    "ticker": "PPL",
    "name": "PPL Corporation",
    "sector": "Utilities"
  },
  {
    "ticker": "PFG",
    "name": "Principal Financial Group",
    "sector": "Financial Services"
  },
  {
    "ticker": "PG",
    "name": "Procter & Gamble",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "PGR",
    "name": "Progressive Corporation",
    "sector": "Financial Services"
  },
  {
    "ticker": "PLD",
    "name": "Prologis",
    "sector": "Real Estate"
  },
  {
    "ticker": "PRU",
    "name": "Prudential Financial",
    "sector": "Financial Services"
  },
  {
    "ticker": "PEG",
    "name": "Public Service Enterprise Group",
    "sector": "Utilities"
  },
  {
    "ticker": "PTC",
    "name": "PTC Inc.",
    "sector": "Technology"
  },
  {
    "ticker": "PSA",
    "name": "Public Storage",
    "sector": "Real Estate"
  },
  {
    "ticker": "PHM",
    "name": "PulteGroup",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "PWR",
    "name": "Quanta Services",
    "sector": "Industrials"
  },
  {
    "ticker": "QCOM",
    "name": "Qualcomm",
    "sector": "Technology"
  },
  {
    "ticker": "DGX",
    "name": "Quest Diagnostics",
    "sector": "Healthcare"
  },
  {
    "ticker": "Q",
    "name": "Qnity Electronics",
    "sector": "Technology"
  },
  {
    "ticker": "RL",
    "name": "Ralph Lauren Corporation",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "RJF",
    "name": "Raymond James Financial",
    "sector": "Financial Services"
  },
  {
    "ticker": "RTX",
    "name": "RTX Corporation",
    "sector": "Industrials"
  },
  {
    "ticker": "O",
    "name": "Realty Income",
    "sector": "Real Estate"
  },
  {
    "ticker": "REG",
    "name": "Regency Centers",
    "sector": "Real Estate"
  },
  {
    "ticker": "REGN",
    "name": "Regeneron Pharmaceuticals",
    "sector": "Healthcare"
  },
  {
    "ticker": "RF",
    "name": "Regions Financial Corporation",
    "sector": "Financial Services"
  },
  {
    "ticker": "RSG",
    "name": "Republic Services",
    "sector": "Industrials"
  },
  {
    "ticker": "RMD",
    "name": "ResMed",
    "sector": "Healthcare"
  },
  {
    "ticker": "RVTY",
    "name": "Revvity",
    "sector": "Healthcare"
  },
  {
    "ticker": "HOOD",
    "name": "Robinhood Markets",
    "sector": "Financial Services"
  },
  {
    "ticker": "ROK",
    "name": "Rockwell Automation",
    "sector": "Industrials"
  },
  {
    "ticker": "ROL",
    "name": "Rollins, Inc.",
    "sector": "Industrials"
  },
  {
    "ticker": "ROP",
    "name": "Roper Technologies",
    "sector": "Technology"
  },
  {
    "ticker": "ROST",
    "name": "Ross Stores",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "RCL",
    "name": "Royal Caribbean Group",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "SPGI",
    "name": "S&P Global",
    "sector": "Financial Services"
  },
  {
    "ticker": "CRM",
    "name": "Salesforce",
    "sector": "Technology"
  },
  {
    "ticker": "SNDK",
    "name": "Sandisk",
    "sector": "Technology"
  },
  {
    "ticker": "SBAC",
    "name": "SBA Communications",
    "sector": "Real Estate"
  },
  {
    "ticker": "SLB",
    "name": "Schlumberger",
    "sector": "Energy"
  },
  {
    "ticker": "STX",
    "name": "Seagate Technology",
    "sector": "Technology"
  },
  {
    "ticker": "SRE",
    "name": "Sempra",
    "sector": "Utilities"
  },
  {
    "ticker": "NOW",
    "name": "ServiceNow",
    "sector": "Technology"
  },
  {
    "ticker": "SHW",
    "name": "Sherwin-Williams",
    "sector": "Basic Materials"
  },
  {
    "ticker": "SPG",
    "name": "Simon Property Group",
    "sector": "Real Estate"
  },
  {
    "ticker": "SWKS",
    "name": "Skyworks Solutions",
    "sector": "Technology"
  },
  {
    "ticker": "SJM",
    "name": "J.M. Smucker Company (The)",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "SW",
    "name": "Smurfit Westrock",
    "sector": "Basic Materials"
  },
  {
    "ticker": "SNA",
    "name": "Snap-on",
    "sector": "Industrials"
  },
  {
    "ticker": "SOLV",
    "name": "Solventum",
    "sector": "Healthcare"
  },
  {
    "ticker": "SO",
    "name": "Southern Company",
    "sector": "Utilities"
  },
  {
    "ticker": "LUV",
    "name": "Southwest Airlines",
    "sector": "Industrials"
  },
  {
    "ticker": "SWK",
    "name": "Stanley Black & Decker",
    "sector": "Industrials"
  },
  {
    "ticker": "SBUX",
    "name": "Starbucks",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "STT",
    "name": "State Street Corporation",
    "sector": "Financial Services"
  },
  {
    "ticker": "STLD",
    "name": "Steel Dynamics",
    "sector": "Basic Materials"
  },
  {
    "ticker": "STE",
    "name": "Steris",
    "sector": "Healthcare"
  },
  {
    "ticker": "SYK",
    "name": "Stryker Corporation",
    "sector": "Healthcare"
  },
  {
    "ticker": "SMCI",
    "name": "Supermicro",
    "sector": "Technology"
  },
  {
    "ticker": "SYF",
    "name": "Synchrony Financial",
    "sector": "Financial Services"
  },
  {
    "ticker": "SNPS",
    "name": "Synopsys",
    "sector": "Technology"
  },
  {
    "ticker": "SYY",
    "name": "Sysco",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "TMUS",
    "name": "T-Mobile US",
    "sector": "Communication Services"
  },
  {
    "ticker": "TROW",
    "name": "T. Rowe Price",
    "sector": "Financial Services"
  },
  {
    "ticker": "TTWO",
    "name": "Take-Two Interactive",
    "sector": "Communication Services"
  },
  {
    "ticker": "TPR",
    "name": "Tapestry, Inc.",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "TRGP",
    "name": "Targa Resources",
    "sector": "Energy"
  },
  {
    "ticker": "TGT",
    "name": "Target Corporation",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "TEL",
    "name": "TE Connectivity",
    "sector": "Technology"
  },
  {
    "ticker": "TDY",
    "name": "Teledyne Technologies",
    "sector": "Technology"
  },
  {
    "ticker": "TER",
    "name": "Teradyne",
    "sector": "Technology"
  },
  {
    "ticker": "TSLA",
    "name": "Tesla, Inc.",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "TXN",
    "name": "Texas Instruments",
    "sector": "Technology"
  },
  {
    "ticker": "TPL",
    "name": "Texas Pacific Land Corporation",
    "sector": "Energy"
  },
  {
    "ticker": "TXT",
    "name": "Textron",
    "sector": "Industrials"
  },
  {
    "ticker": "TMO",
    "name": "Thermo Fisher Scientific",
    "sector": "Healthcare"
  },
  {
    "ticker": "TJX",
    "name": "TJX Companies",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "TKO",
    "name": "TKO Group Holdings",
    "sector": "Communication Services"
  },
  {
    "ticker": "TTD",
    "name": "Trade Desk (The)",
    "sector": "Communication Services"
  },
  {
    "ticker": "TSCO",
    "name": "Tractor Supply",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "TT",
    "name": "Trane Technologies",
    "sector": "Industrials"
  },
  {
    "ticker": "TDG",
    "name": "TransDigm Group",
    "sector": "Industrials"
  },
  {
    "ticker": "TRV",
    "name": "Travelers Companies (The)",
    "sector": "Financial Services"
  },
  {
    "ticker": "TRMB",
    "name": "Trimble Inc.",
    "sector": "Technology"
  },
  {
    "ticker": "TFC",
    "name": "Truist Financial",
    "sector": "Financial Services"
  },
  {
    "ticker": "TYL",
    "name": "Tyler Technologies",
    "sector": "Technology"
  },
  {
    "ticker": "TSN",
    "name": "Tyson Foods",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "USB",
    "name": "U.S. Bancorp",
    "sector": "Financial Services"
  },
  {
    "ticker": "UBER",
    "name": "Uber",
    "sector": "Industrials"
  },
  {
    "ticker": "UDR",
    "name": "UDR, Inc.",
    "sector": "Real Estate"
  },
  {
    "ticker": "ULTA",
    "name": "Ulta Beauty",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "UNP",
    "name": "Union Pacific Corporation",
    "sector": "Industrials"
  },
  {
    "ticker": "UAL",
    "name": "United Airlines Holdings",
    "sector": "Industrials"
  },
  {
    "ticker": "UPS",
    "name": "United Parcel Service",
    "sector": "Industrials"
  },
  {
    "ticker": "URI",
    "name": "United Rentals",
    "sector": "Industrials"
  },
  {
    "ticker": "UNH",
    "name": "UnitedHealth Group",
    "sector": "Healthcare"
  },
  {
    "ticker": "UHS",
    "name": "Universal Health Services",
    "sector": "Healthcare"
  },
  {
    "ticker": "VLO",
    "name": "Valero Energy",
    "sector": "Energy"
  },
  {
    "ticker": "VEEV",
    "name": "Veeva Systems",
    "sector": "Healthcare"
  },
  {
    "ticker": "VTR",
    "name": "Ventas",
    "sector": "Real Estate"
  },
  {
    "ticker": "VLTO",
    "name": "Veralto",
    "sector": "Industrials"
  },
  {
    "ticker": "VRSN",
    "name": "Verisign",
    "sector": "Technology"
  },
  {
    "ticker": "VRSK",
    "name": "Verisk Analytics",
    "sector": "Industrials"
  },
  {
    "ticker": "VZ",
    "name": "Verizon",
    "sector": "Communication Services"
  },
  {
    "ticker": "VRTX",
    "name": "Vertex Pharmaceuticals",
    "sector": "Healthcare"
  },
  {
    "ticker": "VRT",
    "name": "Vertiv",
    "sector": "Industrials"
  },
  {
    "ticker": "VTRS",
    "name": "Viatris",
    "sector": "Healthcare"
  },
  {
    "ticker": "VICI",
    "name": "Vici Properties",
    "sector": "Real Estate"
  },
  {
    "ticker": "V",
    "name": "Visa Inc.",
    "sector": "Financial Services"
  },
  {
    "ticker": "VST",
    "name": "Vistra Corp.",
    "sector": "Utilities"
  },
  {
    "ticker": "VMC",
    "name": "Vulcan Materials Company",
    "sector": "Basic Materials"
  },
  {
    "ticker": "WRB",
    "name": "W. R. Berkley Corporation",
    "sector": "Financial Services"
  },
  {
    "ticker": "GWW",
    "name": "W. W. Grainger",
    "sector": "Industrials"
  },
  {
    "ticker": "WAB",
    "name": "Wabtec",
    "sector": "Industrials"
  },
  {
    "ticker": "WMT",
    "name": "Walmart",
    "sector": "Consumer Defensive"
  },
  {
    "ticker": "DIS",
    "name": "Walt Disney Company (The)",
    "sector": "Communication Services"
  },
  {
    "ticker": "WBD",
    "name": "Warner Bros. Discovery",
    "sector": "Communication Services"
  },
  {
    "ticker": "WM",
    "name": "Waste Management",
    "sector": "Industrials"
  },
  {
    "ticker": "WAT",
    "name": "Waters Corporation",
    "sector": "Healthcare"
  },
  {
    "ticker": "WEC",
    "name": "WEC Energy Group",
    "sector": "Utilities"
  },
  {
    "ticker": "WFC",
    "name": "Wells Fargo",
    "sector": "Financial Services"
  },
  {
    "ticker": "WELL",
    "name": "Welltower",
    "sector": "Real Estate"
  },
  {
    "ticker": "WST",
    "name": "West Pharmaceutical Services",
    "sector": "Healthcare"
  },
  {
    "ticker": "WDC",
    "name": "Western Digital",
    "sector": "Technology"
  },
  {
    "ticker": "WY",
    "name": "Weyerhaeuser",
    "sector": "Real Estate"
  },
  {
    "ticker": "WSM",
    "name": "Williams-Sonoma, Inc.",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "WMB",
    "name": "Williams Companies",
    "sector": "Energy"
  },
  {
    "ticker": "WTW",
    "name": "Willis Towers Watson",
    "sector": "Financial Services"
  },
  {
    "ticker": "WDAY",
    "name": "Workday, Inc.",
    "sector": "Technology"
  },
  {
    "ticker": "WYNN",
    "name": "Wynn Resorts",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "XEL",
    "name": "Xcel Energy",
    "sector": "Utilities"
  },
  {
    "ticker": "XYL",
    "name": "Xylem Inc.",
    "sector": "Industrials"
  },
  {
    "ticker": "YUM",
    "name": "Yum! Brands",
    "sector": "Consumer Cyclical"
  },
  {
    "ticker": "ZBRA",
    "name": "Zebra Technologies",
    "sector": "Technology"
  },
  {
    "ticker": "ZBH",
    "name": "Zimmer Biomet",
    "sector": "Healthcare"
  },
  {
    "ticker": "ZTS",
    "name": "Zoetis",
    "sector": "Healthcare"
  }
];
