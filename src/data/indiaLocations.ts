export interface LocalityPreset {
  name: string;
  pincode: string;
  lat: number;
  lng: number;
}

export interface CityLocationPreset {
  city: string;
  state: string;
  lat: number;
  lng: number;
  localities: LocalityPreset[];
}

export const INDIA_CITY_DIRECTORY: CityLocationPreset[] = [
  {
    city: 'Mumbai',
    state: 'Maharashtra',
    lat: 19.076,
    lng: 72.8777,
    localities: [
      { name: 'Andheri West Market', pincode: '400058', lat: 19.1197, lng: 72.8464 },
      { name: 'Dadar West Market', pincode: '400028', lat: 19.0178, lng: 72.8478 },
      { name: 'Bandra West', pincode: '400050', lat: 19.0596, lng: 72.8295 },
      { name: 'Kurla Market', pincode: '400070', lat: 19.0726, lng: 72.8794 },
      { name: 'Borivali West', pincode: '400092', lat: 19.2307, lng: 72.8567 },
      { name: 'Crawford Market / CST', pincode: '400001', lat: 18.9472, lng: 72.8342 },
    ],
  },
  {
    city: 'New Delhi',
    state: 'Delhi',
    lat: 28.6139,
    lng: 77.209,
    localities: [
      { name: 'Karol Bagh Market', pincode: '110005', lat: 28.6519, lng: 77.1909 },
      { name: 'Chandni Chowk', pincode: '110006', lat: 28.6506, lng: 77.2303 },
      { name: 'Lajpat Nagar Central Market', pincode: '110024', lat: 28.5677, lng: 77.2433 },
      { name: 'Connaught Place', pincode: '110001', lat: 28.6315, lng: 77.2167 },
      { name: 'Rohini Sector 7', pincode: '110085', lat: 28.7145, lng: 77.1165 },
    ],
  },
  {
    city: 'Bengaluru',
    state: 'Karnataka',
    lat: 12.9716,
    lng: 77.5946,
    localities: [
      { name: 'Koramangala', pincode: '560034', lat: 12.9352, lng: 77.6245 },
      { name: 'KR Market / Chickpet', pincode: '560002', lat: 12.9636, lng: 77.5758 },
      { name: 'Indiranagar', pincode: '560038', lat: 12.9784, lng: 77.6408 },
      { name: 'Jayanagar 4th Block', pincode: '560011', lat: 12.9299, lng: 77.5838 },
      { name: 'Yeshwanthpur Market', pincode: '560022', lat: 13.025, lng: 77.554 },
    ],
  },
  {
    city: 'Pune',
    state: 'Maharashtra',
    lat: 18.5204,
    lng: 73.8567,
    localities: [
      { name: 'Kothrud', pincode: '411038', lat: 18.5074, lng: 73.8077 },
      { name: 'Market Yard / Gultekdi', pincode: '411037', lat: 18.4865, lng: 73.8673 },
      { name: 'Shivajinagar', pincode: '411005', lat: 18.5308, lng: 73.8475 },
      { name: 'Hadapsar', pincode: '411028', lat: 18.5089, lng: 73.9259 },
    ],
  },
  {
    city: 'Ramgarh Cantt',
    state: 'Jharkhand',
    lat: 23.6302,
    lng: 85.5194,
    localities: [
      { name: 'Gola Road, Bazar Tand', pincode: '829122', lat: 23.6285, lng: 85.5186 },
      { name: 'Goriyari Bagh, Ramgarh Cantt', pincode: '829122', lat: 23.6266, lng: 85.5142 },
      { name: 'Miloni Club (Milanee Club), Main Road', pincode: '829122', lat: 23.6336, lng: 85.5162 },
      { name: 'Main Road, Ramgarh Cantt', pincode: '829122', lat: 23.6331, lng: 85.5142 },
      { name: 'Subhash Chowk, Ramgarh Cantt', pincode: '829122', lat: 23.6345, lng: 85.5171 },
      { name: 'Thana Chowk, Ramgarh Cantt', pincode: '829122', lat: 23.6368, lng: 85.5122 },
      { name: 'Chatti Bazar, Ramgarh Cantt', pincode: '829122', lat: 23.6355, lng: 85.5138 },
      { name: 'Bijulia, Ramgarh Cantt', pincode: '829122', lat: 23.6245, lng: 85.5245 },
      { name: 'Naisarai, Ramgarh', pincode: '829122', lat: 23.6431, lng: 85.523 },
      { name: 'Marar, Ranchi Road, Ramgarh', pincode: '829117', lat: 23.6495, lng: 85.5262 },
      { name: 'Kuju Market, Ramgarh', pincode: '829316', lat: 23.7222, lng: 85.5045 },
    ],
  },
  {
    city: 'Patna',
    state: 'Bihar',
    lat: 25.5941,
    lng: 85.1376,
    localities: [
      { name: 'Gola Road, Danapur / Bailey Road', pincode: '801503', lat: 25.6185, lng: 85.0596 },
      { name: 'Kankarbagh Main Road', pincode: '800020', lat: 25.5997, lng: 85.1613 },
      { name: 'Boring Road Crossing', pincode: '800001', lat: 25.6152, lng: 85.1157 },
      { name: 'Patna City Chowk', pincode: '800008', lat: 25.5988, lng: 85.222 },
    ],
  },
  {
    city: 'Ranchi',
    state: 'Jharkhand',
    lat: 23.3441,
    lng: 85.3096,
    localities: [
      { name: 'Upper Bazar / Daily Market', pincode: '834001', lat: 23.3728, lng: 85.3236 },
      { name: 'Lalpur Chowk', pincode: '834001', lat: 23.3702, lng: 85.3375 },
      { name: 'Kanta Toli', pincode: '834001', lat: 23.3568, lng: 85.3444 },
    ],
  },
  {
    city: 'Hyderabad',
    state: 'Telangana',
    lat: 17.385,
    lng: 78.4867,
    localities: [
      { name: 'Begum Bazar', pincode: '500012', lat: 17.3729, lng: 78.4682 },
      { name: 'Ameerpet', pincode: '500016', lat: 17.4375, lng: 78.4483 },
      { name: 'Madhapur', pincode: '500081', lat: 17.4486, lng: 78.3908 },
    ],
  },
  {
    city: 'Chennai',
    state: 'Tamil Nadu',
    lat: 13.0827,
    lng: 80.2707,
    localities: [
      { name: 'T. Nagar Pondy Bazaar', pincode: '600017', lat: 13.0418, lng: 80.2341 },
      { name: 'Parrys Corner / George Town', pincode: '600001', lat: 13.0915, lng: 80.2877 },
      { name: 'Velachery', pincode: '600042', lat: 12.9815, lng: 80.218 },
    ],
  },
  {
    city: 'Kolkata',
    state: 'West Bengal',
    lat: 22.5726,
    lng: 88.3639,
    localities: [
      { name: 'Burrabazar', pincode: '700007', lat: 22.5819, lng: 88.3522 },
      { name: 'Salt Lake Sector V', pincode: '700091', lat: 22.5726, lng: 88.4319 },
      { name: 'Gariahat Market', pincode: '700019', lat: 22.5177, lng: 88.366 },
    ],
  },
  {
    city: 'Ahmedabad',
    state: 'Gujarat',
    lat: 23.0225,
    lng: 72.5714,
    localities: [
      { name: 'Manek Chowk', pincode: '380001', lat: 23.0238, lng: 72.5877 },
      { name: 'Satellite / SG Highway', pincode: '380015', lat: 23.0268, lng: 72.5177 },
    ],
  },
  {
    city: 'Jaipur',
    state: 'Rajasthan',
    lat: 26.9124,
    lng: 75.7873,
    localities: [
      { name: 'Johari Bazar', pincode: '302003', lat: 26.9196, lng: 75.8266 },
      { name: 'Vaishali Nagar', pincode: '302021', lat: 26.9114, lng: 75.7445 },
    ],
  },
  {
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    lat: 26.8467,
    lng: 80.9462,
    localities: [
      { name: 'Aminabad Market', pincode: '226018', lat: 26.8473, lng: 80.9277 },
      { name: 'Hazratganj', pincode: '226001', lat: 26.8505, lng: 80.9462 },
    ],
  },
  {
    city: 'Surat',
    state: 'Gujarat',
    lat: 21.1702,
    lng: 72.8311,
    localities: [
      { name: 'Ring Road Textile Market', pincode: '395002', lat: 21.1922, lng: 72.8427 },
      { name: 'Adajan', pincode: '395009', lat: 21.1995, lng: 72.7933 },
    ],
  },
  {
    city: 'Indore',
    state: 'Madhya Pradesh',
    lat: 22.7196,
    lng: 75.8577,
    localities: [
      { name: 'Rajwada / Sarafa Bazar', pincode: '452002', lat: 22.7185, lng: 75.8548 },
      { name: 'Vijay Nagar', pincode: '452010', lat: 22.7533, lng: 75.8937 },
    ],
  },
];

export interface KnownIndiaPlaceEntry {
  id: string;
  primaryName: string;
  secondaryLabel: string;
  fullLabel: string;
  city: string;
  area: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
  placeType: string;
  aliases?: string[];
}

export const KNOWN_INDIA_PLACES: KnownIndiaPlaceEntry[] = [
  ...INDIA_CITY_DIRECTORY.flatMap((c) =>
    c.localities.map((loc) => ({
      id: `dir_${c.city}_${loc.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
      primaryName: loc.name,
      secondaryLabel: `${c.city}, ${c.state} ${loc.pincode}`,
      fullLabel: `${loc.name}, ${c.city}, ${c.state} ${loc.pincode}`,
      city: c.city,
      area: loc.name,
      state: c.state,
      pincode: loc.pincode,
      lat: loc.lat,
      lng: loc.lng,
      placeType: 'market',
    }))
  ),
  {
    id: 'extra_goriyari_bagh_ramgarh',
    primaryName: 'Goriyari Bagh (Gariyadih), Ramgarh Cantt',
    secondaryLabel: 'Ramgarh Cantt, Jharkhand 829122',
    fullLabel: 'Goriyari Bagh, Ramgarh Cantt, Jharkhand 829122',
    city: 'Ramgarh Cantt',
    area: 'Goriyari Bagh',
    state: 'Jharkhand',
    pincode: '829122',
    lat: 23.6266,
    lng: 85.5142,
    placeType: 'locality',
    aliases: ['goriyaribag', 'goriyari bag', 'goriyaribagh', 'gariyadih', 'goriyadih', 'goriari bag'],
  },
  {
    id: 'extra_miloni_club_ramgarh',
    primaryName: 'Miloni Club (Milanee Club), Main Road',
    secondaryLabel: 'Ramgarh Cantt, Jharkhand 829122',
    fullLabel: 'Miloni Club, Main Road, Ramgarh Cantt, Jharkhand 829122',
    city: 'Ramgarh Cantt',
    area: 'Miloni Club, Main Road',
    state: 'Jharkhand',
    pincode: '829122',
    lat: 23.6336,
    lng: 85.5162,
    placeType: 'landmark',
    aliases: ['miloni club', 'miloni', 'milanee club', 'milanee', 'miloni club ramgarh'],
  },
  {
    id: 'extra_nawabganj_ramgarh',
    primaryName: 'Nawabganj / Lohar Tola, Ramgarh Cantt',
    secondaryLabel: 'Ramgarh Cantt, Jharkhand 829122',
    fullLabel: 'Nawabganj, Ramgarh Cantt, Jharkhand 829122',
    city: 'Ramgarh Cantt',
    area: 'Nawabganj',
    state: 'Jharkhand',
    pincode: '829122',
    lat: 23.6318,
    lng: 85.5179,
    placeType: 'locality',
    aliases: ['nawabganj ramgarh', 'lohar tola ramgarh', 'ramgarh cantt'],
  },
  // Additional multi-state Gola Road / Bazar Tand / regional market hubs for realistic progressive filtering
  {
    id: 'extra_gola_road_bazar_tand_ramgarh_main',
    primaryName: 'Gola Road, Bazar Tand (Near Railway Crossing)',
    secondaryLabel: 'Ramgarh Cantt, Jharkhand 829122',
    fullLabel: 'Gola Road, Bazar Tand, Ramgarh Cantt, Jharkhand 829122',
    city: 'Ramgarh Cantt',
    area: 'Gola Road, Bazar Tand',
    state: 'Jharkhand',
    pincode: '829122',
    lat: 23.6279,
    lng: 85.5198,
    placeType: 'road',
    aliases: ['gola road bazar taan', 'bazar taan', 'ramgarh cantt'],
  },
  {
    id: 'extra_gola_road_muzaffarpur',
    primaryName: 'Gola Road, Saraiyaganj',
    secondaryLabel: 'Muzaffarpur, Bihar 842001',
    fullLabel: 'Gola Road, Saraiyaganj, Muzaffarpur, Bihar 842001',
    city: 'Muzaffarpur',
    area: 'Gola Road',
    state: 'Bihar',
    pincode: '842001',
    lat: 26.1219,
    lng: 85.3905,
    placeType: 'road',
  },
  {
    id: 'extra_gola_road_bakarganj_patna',
    primaryName: 'Gola Road, Bakarganj',
    secondaryLabel: 'Patna, Bihar 800004',
    fullLabel: 'Gola Road, Bakarganj, Patna, Bihar 800004',
    city: 'Patna',
    area: 'Gola Road, Bakarganj',
    state: 'Bihar',
    pincode: '800004',
    lat: 25.6195,
    lng: 85.1518,
    placeType: 'road',
  },
  {
    id: 'extra_gola_road_nawabganj',
    primaryName: 'Gola Road, Station Market',
    secondaryLabel: 'Gola Gokarannath, Uttar Pradesh 262802',
    fullLabel: 'Gola Road, Station Market, Lakhimpur Kheri, Uttar Pradesh 262802',
    city: 'Lakhimpur Kheri',
    area: 'Gola Road',
    state: 'Uttar Pradesh',
    pincode: '262802',
    lat: 28.0815,
    lng: 80.4694,
    placeType: 'road',
  },
  {
    id: 'extra_bazar_tand_ramgarh_bus',
    primaryName: 'Bazar Tand Sabzi Mandi, Gola Road',
    secondaryLabel: 'Ramgarh Cantt, Jharkhand 829122',
    fullLabel: 'Bazar Tand Sabzi Mandi, Gola Road, Ramgarh Cantt, Jharkhand 829122',
    city: 'Ramgarh Cantt',
    area: 'Bazar Tand Sabzi Mandi',
    state: 'Jharkhand',
    pincode: '829122',
    lat: 23.6295,
    lng: 85.5172,
    placeType: 'market',
  },
  {
    id: 'extra_bazar_tand_dhanbad',
    primaryName: 'Bazar Tand, Bank More',
    secondaryLabel: 'Dhanbad, Jharkhand 826001',
    fullLabel: 'Bazar Tand, Bank More, Dhanbad, Jharkhand 826001',
    city: 'Dhanbad',
    area: 'Bazar Tand, Bank More',
    state: 'Jharkhand',
    pincode: '826001',
    lat: 23.7907,
    lng: 86.4252,
    placeType: 'market',
  },
  {
    id: 'extra_bazar_tand_hazaribagh',
    primaryName: 'Bazar Tand, Main Market',
    secondaryLabel: 'Hazaribagh, Jharkhand 825301',
    fullLabel: 'Bazar Tand, Main Market, Hazaribagh, Jharkhand 825301',
    city: 'Hazaribagh',
    area: 'Bazar Tand',
    state: 'Jharkhand',
    pincode: '825301',
    lat: 23.9925,
    lng: 85.3637,
    placeType: 'market',
  },
];
