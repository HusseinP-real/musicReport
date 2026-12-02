import type { PlayRecord } from './types';

export interface ReplayAlbumSummary {
  rank: number;
  albumName: string;
  artistName: string;
  minutes: number;
}

export interface ReplayMonthChampion {
  monthKey: string;
  topArtist: string;
  topSong: { trackName: string; artistName: string };
  topAlbum: { albumName: string; artistName: string };
}

export interface ReplayYearComparisonItem {
  kind: 'artist' | 'song' | 'album';
  y2026: { title: string; subtitle: string; value: number; unit: 'minutes' | 'plays' };
  y2025: { title: string; subtitle: string; value: number; unit: 'minutes' | 'plays' };
}

export interface ReplaySummary {
  year: number;
  region: string;
  topGenres: string[];
  topAlbumsReplay: ReplayAlbumSummary[];
  monthlyChampions: ReplayMonthChampion[];
  yearComparison: ReplayYearComparisonItem[];
}

export const DEMO_REPLAY_SUMMARY: ReplaySummary = {
  year: 2026,
  region: 'Australia',
  topGenres: ['Pop', 'Alternative', 'Rock', 'R&B & Soul', 'Pop Rock'],
  topAlbumsReplay: [
    { rank: 1, albumName: 'Day and Night', artistName: 'Carly Rae Jepsen', minutes: 654 },
    { rank: 2, albumName: "Whatever's Clever!", artistName: 'Charlie Puth', minutes: 317 },
    { rank: 3, albumName: 'Hurry Up Tomorrow (Video Edition)', artistName: 'The Weeknd', minutes: 192 },
    { rank: 4, albumName: 'ABBA Gold: Greatest Hits (40th Anniversary Edition)', artistName: 'ABBA', minutes: 35 },
    { rank: 5, albumName: 'Unshatter Film Soundtrack (Live)', artistName: 'LINKIN PARK', minutes: 27 },
    { rank: 6, albumName: 'Spectrum', artistName: 'Westlife', minutes: 23 },
    { rank: 7, albumName: 'Live At SoFi Stadium', artistName: 'The Weeknd', minutes: 23 },
    { rank: 8, albumName: '25 - The Ultimate Collection', artistName: 'Westlife', minutes: 20 },
    { rank: 9, albumName: 'rosie', artistName: 'ROSÉ', minutes: 19 },
    { rank: 10, albumName: 'Dawn FM', artistName: 'The Weeknd', minutes: 15 },
    { rank: 11, albumName: 'I Only Trust Rock n Roll', artistName: 'The Living End', minutes: 13 },
    { rank: 12, albumName: 'Need Your Love - Single', artistName: 'OneRepublic', minutes: 11 },
  ],
  monthlyChampions: [
    {
      monthKey: '2026-01',
      topArtist: 'The Weeknd',
      topSong: { trackName: 'I Still Have Faith In You', artistName: 'ABBA' },
      topAlbum: { albumName: 'Hurry Up Tomorrow (Video Edition)', artistName: 'The Weeknd' },
    },
    {
      monthKey: '2026-02',
      topArtist: 'OneRepublic',
      topSong: { trackName: 'Cry', artistName: 'Charlie Puth & Kenny G' },
      topAlbum: { albumName: 'ABBA Gold: Greatest Hits (40th Anniversary Edition)', artistName: 'ABBA' },
    },
    {
      monthKey: '2026-03',
      topArtist: 'Charlie Puth',
      topSong: { trackName: 'Opening', artistName: 'Ed Sheeran' },
      topAlbum: { albumName: "Whatever's Clever!", artistName: 'Charlie Puth' },
    },
    {
      monthKey: '2026-04',
      topArtist: 'OneRepublic',
      topSong: { trackName: 'Reply To This', artistName: 'Charlie Puth' },
      topAlbum: { albumName: "Whatever's Clever!", artistName: 'Charlie Puth' },
    },
    {
      monthKey: '2026-05',
      topArtist: 'OneRepublic',
      topSong: { trackName: 'First Time Feeling', artistName: 'Westlife' },
      topAlbum: { albumName: "Whatever's Clever!", artistName: 'Charlie Puth' },
    },
    {
      monthKey: '2026-06',
      topArtist: 'The Living End',
      topSong: { trackName: 'I Only Trust Rock n Roll', artistName: 'The Living End' },
      topAlbum: { albumName: "Whatever's Clever!", artistName: 'Charlie Puth' },
    },
    {
      monthKey: '2026-07',
      topArtist: 'The Living End',
      topSong: { trackName: 'On Wires', artistName: 'Carly Rae Jepsen' },
      topAlbum: { albumName: 'Day and Night', artistName: 'Carly Rae Jepsen' },
    },
    {
      monthKey: '2026-08',
      topArtist: 'The Living End',
      topSong: { trackName: 'Don’t Leave Me on the Dance Floor', artistName: 'Carly Rae Jepsen' },
      topAlbum: { albumName: 'Day and Night', artistName: 'Carly Rae Jepsen' },
    },
    {
      monthKey: '2026-09',
      topArtist: 'Carly Rae Jepsen',
      topSong: { trackName: 'Terranova', artistName: 'Janina' },
      topAlbum: { albumName: 'Day and Night', artistName: 'Carly Rae Jepsen' },
    },
    {
      monthKey: '2026-10',
      topArtist: 'Carly Rae Jepsen',
      topSong: { trackName: 'Cut To The Feeling', artistName: 'Carly Rae Jepsen' },
      topAlbum: { albumName: 'Day and Night (Continued)', artistName: 'Carly Rae Jepsen' },
    },
    {
      monthKey: '2026-11',
      topArtist: 'Carly Rae Jepsen',
      topSong: { trackName: 'Curiosity', artistName: 'Carly Rae Jepsen' },
      topAlbum: { albumName: "Whatever's Clever!", artistName: 'Charlie Puth' },
    },
  ],
  yearComparison: [
    {
      kind: 'artist',
      y2026: { title: 'Carly Rae Jepsen', subtitle: '2026', value: 4066, unit: 'minutes' },
      y2025: { title: 'Green Day', subtitle: '2025', value: 4052, unit: 'minutes' },
    },
    {
      kind: 'song',
      y2026: { title: 'Piano Man', subtitle: 'Billy Joel', value: 138, unit: 'plays' },
      y2025: { title: 'Moth To A Flame', subtitle: 'Swedish House Mafia & The Weeknd', value: 79, unit: 'plays' },
    },
    {
      kind: 'album',
      y2026: { title: 'Day and Night', subtitle: 'Carly Rae Jepsen', value: 654, unit: 'minutes' },
      y2025: { title: "Fearless (Taylor's Version)", subtitle: 'Taylor Swift', value: 155, unit: 'minutes' },
    },
  ],
};

export const TOP_20_ARTISTS_2026: readonly { artistName: string; minutes: number }[] = [
  { artistName: 'Carly Rae Jepsen', minutes: 4066 },
  { artistName: 'Charlie Puth', minutes: 3406 },
  { artistName: 'OneRepublic', minutes: 3261 },
  { artistName: 'The Living End', minutes: 3162 },
  { artistName: 'The Weeknd', minutes: 2925 },
  { artistName: 'Westlife', minutes: 2432 },
  { artistName: 'Green Day', minutes: 2151 },
  { artistName: 'AC/DC', minutes: 1938 },
  { artistName: 'Avril Lavigne', minutes: 1880 },
  { artistName: 'Ed Sheeran', minutes: 1687 },
  { artistName: 'Vance Joy', minutes: 1507 },
  { artistName: 'Shawn Mendes', minutes: 1258 },
  { artistName: 'Backstreet Boys', minutes: 1156 },
  { artistName: 'ABBA', minutes: 801 },
  { artistName: 'The Goo Goo Dolls', minutes: 748 },
  { artistName: "μ's", minutes: 716 },
  { artistName: 'Boyz II Men', minutes: 706 },
  { artistName: 'Billy Joel', minutes: 698 },
  { artistName: 'Coldplay', minutes: 626 },
  { artistName: 'Adele', minutes: 581 },
];

export interface ReplayTrackEntry {
  rank: number;
  trackName: string;
  artistName: string;
  albumName: string;
  plays: number;
  peakMonth?: number; // 0..10 (Jan..Nov)
}

export const TOP_SONGS_2026: readonly ReplayTrackEntry[] = [
  { rank: 1, trackName: 'Piano Man', artistName: 'Billy Joel', albumName: 'Piano Man', plays: 138 },
  { rank: 2, trackName: 'Iris', artistName: 'The Goo Goo Dolls', albumName: 'Dizzy Up the Girl', plays: 127 },
  { rank: 3, trackName: 'Sideways', artistName: 'Charlie Puth & Coco Jones', albumName: "Whatever's Clever!", plays: 113 },
  { rank: 4, trackName: 'I Still Have Faith In You', artistName: 'ABBA', albumName: 'Voyage', plays: 109, peakMonth: 0 },
  { rank: 5, trackName: 'Shape of My Heart', artistName: 'Backstreet Boys', albumName: 'Black & Blue', plays: 109 },
  { rank: 6, trackName: 'Reply To This', artistName: 'Charlie Puth', albumName: 'Reply To This - Single', plays: 105, peakMonth: 3 },
  { rank: 7, trackName: 'Dream On', artistName: 'Aerosmith', albumName: 'Aerosmith', plays: 99 },
  { rank: 8, trackName: 'Opening', artistName: 'Ed Sheeran', albumName: 'Play', plays: 94, peakMonth: 2 },
  { rank: 9, trackName: 'I Only Trust Rock n Roll', artistName: 'The Living End', albumName: 'I Only Trust Rock n Roll', plays: 91, peakMonth: 5 },
  { rank: 10, trackName: 'Cry', artistName: 'Charlie Puth & Kenny G', albumName: "Whatever's Clever!", plays: 90, peakMonth: 1 },
  { rank: 11, trackName: 'Rising Up From the Ashes', artistName: 'The Living End', albumName: 'Roll On', plays: 87 },
  { rank: 12, trackName: 'West Coast', artistName: 'OneRepublic', albumName: 'Artificial Paradise', plays: 87 },
  { rank: 13, trackName: 'Lose Somebody', artistName: 'Kygo & OneRepublic', albumName: 'Golden Hour', plays: 86 },
  { rank: 14, trackName: 'Need Your Love', artistName: 'OneRepublic', albumName: 'Need Your Love - Single', plays: 85 },
  { rank: 15, trackName: 'I Used To Be Cringe', artistName: 'Charlie Puth', albumName: "Whatever's Clever!", plays: 85 },
  { rank: 16, trackName: 'Home', artistName: 'Charlie Puth & Hikaru Utada', albumName: "Whatever's Clever!", plays: 84 },
  { rank: 17, trackName: 'End of the Road', artistName: 'Boyz II Men', albumName: 'Cooleyhighharmony', plays: 82 },
  { rank: 18, trackName: 'Lay It On Me', artistName: 'Vance Joy', albumName: 'Nation of Two', plays: 82 },
  { rank: 19, trackName: 'Faint', artistName: 'LINKIN PARK', albumName: 'Meteora', plays: 82 },
  { rank: 20, trackName: 'Golden', artistName: 'HUNTR/X, EJAE, AUDREY NUNA, REI AMI & KPop Demon Hunters Cast', albumName: 'KPop Demon Hunters (Soundtrack)', plays: 80 },
  { rank: 21, trackName: 'First Time Feeling', artistName: 'Westlife', albumName: '25 - The Ultimate Collection', plays: 78, peakMonth: 4 },
  { rank: 22, trackName: 'All The Right Moves (2026 Remastered)', artistName: 'OneRepublic', albumName: 'Waking Up', plays: 76 },
  { rank: 23, trackName: 'Run', artistName: 'OneRepublic', albumName: 'Human', plays: 76 },
  { rank: 24, trackName: 'Hurry Up Tomorrow', artistName: 'The Weeknd', albumName: 'Hurry Up Tomorrow (Video Edition)', plays: 74 },
  { rank: 25, trackName: 'Burning Heart', artistName: 'Carly Rae Jepsen', albumName: 'Day and Night', plays: 74 },
  { rank: 26, trackName: 'Hey Brother', artistName: 'Charlie Puth', albumName: "Whatever's Clever!", plays: 74 },
  { rank: 27, trackName: 'Sweet Caroline (Single Version)', artistName: 'Neil Diamond', albumName: 'Sweet Caroline', plays: 74 },
  { rank: 28, trackName: 'Beat Yourself Up', artistName: 'Charlie Puth', albumName: "Whatever's Clever!", plays: 74 },
  { rank: 29, trackName: "I'll Make Love to You", artistName: 'Boyz II Men', albumName: 'II', plays: 71 },
  { rank: 30, trackName: 'I Was Never There', artistName: 'The Weeknd & Gesaffelstein', albumName: 'My Dear Melancholy,', plays: 71 },
  { rank: 31, trackName: 'Missing Piece', artistName: 'Vance Joy', albumName: 'In Our Own Sweet Time', plays: 71 },
  { rank: 32, trackName: 'Your Love Amazes Me', artistName: 'Westlife', albumName: '25 - The Ultimate Collection', plays: 71 },
  { rank: 33, trackName: 'Sleep On it', artistName: 'The Living End', albumName: 'The Living End', plays: 69 },
  { rank: 34, trackName: 'Baptized In Fear', artistName: 'The Weeknd', albumName: 'Hurry Up Tomorrow (Video Edition)', plays: 67 },
  { rank: 35, trackName: 'I Lived', artistName: 'OneRepublic', albumName: 'Native', plays: 66 },
  { rank: 36, trackName: 'Wake Up', artistName: 'The Living End', albumName: 'State of Emergency', plays: 65 },
  { rank: 37, trackName: 'Alfie', artistName: 'The Living End', albumName: 'I Only Trust Rock n Roll', plays: 64 },
  { rank: 38, trackName: 'Sunshine', artistName: 'OneRepublic', albumName: 'Artificial Paradise', plays: 64 },
  { rank: 39, trackName: 'Fire and the Flood', artistName: 'Vance Joy', albumName: 'Dream Your Life Away', plays: 63 },
  { rank: 40, trackName: 'September', artistName: 'Earth, Wind & Fire', albumName: 'The Best of Earth, Wind & Fire, Vol. 1', plays: 63 },
  { rank: 41, trackName: 'Terranova', artistName: 'Janina', albumName: 'Terranova - Single', plays: 63, peakMonth: 8 },
  { rank: 42, trackName: 'Saturday Sun', artistName: 'Vance Joy', albumName: 'Nation of Two', plays: 62 },
  { rank: 43, trackName: 'Everybody Hurts', artistName: 'Avril Lavigne', albumName: 'Goodbye Lullaby', plays: 61 },
  { rank: 44, trackName: "I Ain't Worried", artistName: 'OneRepublic', albumName: 'Artificial Paradise', plays: 61 },
  { rank: 45, trackName: 'If I Lose Myself (Alesso vs OneRepublic)', artistName: 'OneRepublic & Alesso', albumName: 'Native', plays: 60 },
  { rank: 46, trackName: 'Riptide', artistName: 'Vance Joy', albumName: 'Dream Your Life Away', plays: 60 },
  { rank: 47, trackName: 'Don’t Leave Me on the Dance Floor', artistName: 'Carly Rae Jepsen', albumName: 'Day and Night', plays: 60, peakMonth: 7 },
  { rank: 48, trackName: 'Rescue Me', artistName: 'OneRepublic', albumName: 'Human', plays: 60 },
  { rank: 49, trackName: 'Love Runs Out', artistName: 'OneRepublic', albumName: 'Native', plays: 59 },
  { rank: 50, trackName: 'Whole Lotta Rosie', artistName: 'AC/DC', albumName: 'Let There Be Rock', plays: 58 },
  { rank: 51, trackName: 'Prisoner of Society', artistName: 'The Living End', albumName: 'The Living End', plays: 58 },
  { rank: 52, trackName: 'Stop and Stare', artistName: 'OneRepublic', albumName: 'Dreaming Out Loud', plays: 58 },
  { rank: 53, trackName: 'Divine Feelings', artistName: 'Vance Joy', albumName: 'Divine Feelings - Single', plays: 58 },
  { rank: 54, trackName: 'WHERE IS MY HUSBAND!', artistName: 'RAYE', albumName: 'WHERE IS MY HUSBAND! - Single', plays: 58 },
  { rank: 55, trackName: 'Oh Lord', artistName: 'Foxy Shazam', albumName: 'Foxy Shazam', plays: 57 },
  { rank: 56, trackName: 'On Wires', artistName: 'Carly Rae Jepsen', albumName: 'Day and Night', plays: 57, peakMonth: 6 },
  { rank: 57, trackName: 'Changes', artistName: 'Charlie Puth', albumName: "Whatever's Clever!", plays: 57 },
  { rank: 58, trackName: 'Beautiful Life', artistName: 'Westlife', albumName: 'Wild Dreams', plays: 57 },
  { rank: 59, trackName: 'After All', artistName: 'Carly Rae Jepsen', albumName: 'Day and Night', plays: 56 },
  { rank: 60, trackName: 'Halo', artistName: 'Beyoncé', albumName: 'I AM... SASHA FIERCE', plays: 56 },
  { rank: 61, trackName: "Who's Gonna Save Us?", artistName: 'The Living End', albumName: 'Roll On', plays: 56 },
  { rank: 62, trackName: 'Lose My Mind (feat. Doja Cat) [From F1® The Movie]', artistName: 'Don Toliver', albumName: 'F1 The Album', plays: 56 },
  { rank: 63, trackName: 'Sapphire', artistName: 'Ed Sheeran', albumName: 'Play', plays: 56 },
  { rank: 64, trackName: 'New Divide', artistName: 'LINKIN PARK', albumName: 'New Divide - Single', plays: 54 },
  { rank: 65, trackName: 'Camera', artistName: 'Ed Sheeran', albumName: 'Play', plays: 54 },
  { rank: 66, trackName: 'Hot', artistName: 'Avril Lavigne', albumName: 'The Best Damn Thing', plays: 54 },
  { rank: 67, trackName: 'Cut To The Feeling', artistName: 'Carly Rae Jepsen', albumName: 'Cut To The Feeling - Single', plays: 54, peakMonth: 9 },
  { rank: 68, trackName: 'Thriller', artistName: 'Michael Jackson', albumName: 'Thriller', plays: 53 },
  { rank: 69, trackName: 'Roller', artistName: 'The Living End', albumName: 'I Only Trust Rock n Roll', plays: 53 },
  { rank: 70, trackName: 'Save the Day', artistName: 'The Living End', albumName: 'The Living End', plays: 53 },
  { rank: 71, trackName: 'Without a Warning', artistName: 'The Weeknd', albumName: 'Hurry Up Tomorrow (Video Edition)', plays: 52 },
  { rank: 72, trackName: 'Little Talks', artistName: 'Of Monsters and Men', albumName: 'My Head Is an Animal', plays: 52 },
  { rank: 73, trackName: 'Modern Loneliness', artistName: 'LAUV', albumName: "~how i'm feeling~", plays: 52 },
  { rank: 74, trackName: "It's Hard To Stop Loving", artistName: 'Gage Dancin', albumName: "It's Hard To Stop Loving - Single", plays: 52 },
  { rank: 75, trackName: 'Moth To A Flame', artistName: 'Swedish House Mafia & The Weeknd', albumName: 'Dawn FM', plays: 51 },
  { rank: 76, trackName: 'Stiff Upper Lip', artistName: 'AC/DC', albumName: 'Stiff Upper Lip', plays: 51 },
  { rank: 77, trackName: 'Slide', artistName: 'The Goo Goo Dolls', albumName: 'Dizzy Up the Girl', plays: 51 },
  { rank: 78, trackName: 'Reminder', artistName: 'The Weeknd', albumName: 'Starboy', plays: 51 },
  { rank: 79, trackName: 'LA Girls', artistName: 'Charlie Puth', albumName: 'Voicenotes', plays: 51 },
  { rank: 80, trackName: 'For Those About to Rock (We Salute You)', artistName: 'AC/DC', albumName: 'For Those About to Rock (We Salute You)', plays: 50 },
  { rank: 81, trackName: 'Hells Bells', artistName: 'AC/DC', albumName: 'Back in Black', plays: 50 },
  { rank: 82, trackName: 'Olivia', artistName: 'One Direction', albumName: 'Made in the A.M.', plays: 50 },
  { rank: 83, trackName: 'doppelgänger', artistName: 'Creepy Nuts', albumName: 'LEGION', plays: 50 },
  { rank: 84, trackName: 'When You Tell Me That You Love Me', artistName: 'Diana Ross', albumName: 'The Force Behind the Power', plays: 49 },
  { rank: 85, trackName: 'Paloma Blanca', artistName: 'The George Baker Selection', albumName: 'Paloma Blanca', plays: 49 },
  { rank: 86, trackName: 'Chances', artistName: 'Backstreet Boys', albumName: 'DNA', plays: 49 },
  { rank: 87, trackName: 'Good Life (2026 Remastered)', artistName: 'OneRepublic', albumName: 'Waking Up', plays: 48 },
  { rank: 88, trackName: 'Something I Need', artistName: 'OneRepublic', albumName: 'Native', plays: 48 },
  { rank: 89, trackName: 'Savior', artistName: 'Rise Against', albumName: 'Appeal to Reason', plays: 48 },
  { rank: 90, trackName: 'When You Tell Me That You Love Me (Single Mix)', artistName: 'Diana Ross & Westlife', albumName: 'Face to Face', plays: 48 },
  { rank: 91, trackName: 'Lonely Side of the Bed', artistName: 'Carly Rae Jepsen', albumName: 'Day and Night', plays: 48 },
  { rank: 92, trackName: 'Stitches', artistName: 'Shawn Mendes', albumName: 'Handwritten', plays: 48 },
  { rank: 93, trackName: 'Shot Down In Flames', artistName: 'AC/DC', albumName: 'Highway to Hell', plays: 48 },
  { rank: 94, trackName: 'Feel Again', artistName: 'OneRepublic', albumName: 'Native', plays: 48 },
  { rank: 95, trackName: 'Wonderwall (Remastered)', artistName: 'Oasis', albumName: "(What's the Story) Morning Glory?", plays: 47 },
  { rank: 96, trackName: 'Pray For Me', artistName: 'The Weeknd, Kendrick Lamar', albumName: 'Black Panther: The Album', plays: 47 },
  { rank: 97, trackName: 'Second Solution', artistName: 'The Living End', albumName: 'The Living End', plays: 47 },
  { rank: 98, trackName: 'The Loneliest Time (feat. Rufus Wainwright)', artistName: 'Carly Rae Jepsen', albumName: 'The Loneliest Time', plays: 46 },
  { rank: 99, trackName: 'All Torn Down', artistName: 'The Living End', albumName: 'The Living End', plays: 46 },
  { rank: 100, trackName: "We Don't Talk Anymore (feat. Selena Gomez) [Mr. Collipark Remix]", artistName: 'Charlie Puth', albumName: "We Don't Talk Anymore (Remixes) - EP", plays: 46 },
];

const NOVEMBER_CHAMPION_TRACK: ReplayTrackEntry = {
  rank: 101,
  trackName: 'Curiosity',
  artistName: 'Carly Rae Jepsen',
  albumName: 'Kiss',
  plays: 45,
  peakMonth: 10,
};

interface CatalogTrack {
  trackName: string;
  albumName: string;
}

const ARTIST_CATALOG_FILLERS: Record<string, CatalogTrack[]> = {
  'Carly Rae Jepsen': [
    { trackName: 'Run Away with Me', albumName: 'Day and Night' },
    { trackName: 'Call Me Maybe', albumName: 'Day and Night' },
    { trackName: 'Your Type', albumName: 'Day and Night' },
    { trackName: 'Emotion', albumName: 'Day and Night' },
    { trackName: 'Boy Problems', albumName: 'Day and Night' },
    { trackName: 'Let’s Get Lost', albumName: 'Day and Night' },
    { trackName: 'Gimmie Love', albumName: 'Day and Night' },
    { trackName: 'All That', albumName: 'Day and Night' },
    { trackName: 'When I Needed You', albumName: 'Day and Night' },
    { trackName: 'Warm Blood', albumName: 'Day and Night' },
    { trackName: 'Making the Most of the Night', albumName: 'Day and Night' },
    { trackName: 'Favourite Colour', albumName: 'Day and Night' },
    { trackName: 'Too Much', albumName: 'Day and Night (Continued)' },
    { trackName: 'Julien', albumName: 'Day and Night (Continued)' },
    { trackName: 'Want You in My Room', albumName: 'Day and Night (Continued)' },
    { trackName: 'Now That I Found You', albumName: 'Dedicated' },
    { trackName: 'No Drug Like Me', albumName: 'Dedicated' },
    { trackName: 'Party for One', albumName: 'Dedicated' },
    { trackName: 'Talking to Yourself', albumName: 'The Loneliest Time' },
    { trackName: 'Beach House', albumName: 'The Loneliest Time' },
    { trackName: 'Western Wind', albumName: 'The Loneliest Time' },
    { trackName: 'Surrender My Heart', albumName: 'The Loneliest Time' },
    { trackName: 'Psychedelic Switch', albumName: 'The Loveliest Time' },
    { trackName: 'Shy Boy', albumName: 'The Loveliest Time' },
    { trackName: 'Kollage', albumName: 'The Loveliest Time' },
  ],
  'Charlie Puth': [
    { trackName: 'Attention', albumName: "Whatever's Clever!" },
    { trackName: 'How Long', albumName: "Whatever's Clever!" },
    { trackName: 'Done for Me', albumName: "Whatever's Clever!" },
    { trackName: 'The Way I Am', albumName: "Whatever's Clever!" },
    { trackName: 'Light Switch', albumName: "Whatever's Clever!" },
    { trackName: 'Left and Right', albumName: "Whatever's Clever!" },
    { trackName: "That's Hilarious", albumName: "Whatever's Clever!" },
    { trackName: 'Loser', albumName: "Whatever's Clever!" },
    { trackName: 'Smells Like Me', albumName: "Whatever's Clever!" },
    { trackName: 'Marks On My Neck', albumName: "Whatever's Clever!" },
    { trackName: 'BOY', albumName: 'Voicenotes' },
    { trackName: 'Slow It Down', albumName: 'Voicenotes' },
    { trackName: 'Patient', albumName: 'Voicenotes' },
    { trackName: 'Somebody Told Me', albumName: 'Voicenotes' },
    { trackName: 'One Call Away', albumName: 'Nine Track Mind' },
    { trackName: 'Marvin Gaye', albumName: 'Nine Track Mind' },
    { trackName: 'Dangerously', albumName: 'Nine Track Mind' },
    { trackName: 'Tears On My Piano', albumName: 'CHARLIE' },
  ],
  OneRepublic: [
    { trackName: 'Counting Stars', albumName: 'Native' },
    { trackName: 'If I Lose Myself', albumName: 'Native' },
    { trackName: 'Secrets', albumName: 'Waking Up' },
    { trackName: 'Apologize', albumName: 'Dreaming Out Loud' },
    { trackName: 'Someday', albumName: 'Human' },
    { trackName: 'Didn’t I', albumName: 'Human' },
    { trackName: 'Kids', albumName: 'Oh My My' },
    { trackName: 'Wherever I Go', albumName: 'Oh My My' },
  ],
  'The Living End': [
    { trackName: 'White Noise', albumName: 'White Noise' },
    { trackName: 'How Do We Know', albumName: 'White Noise' },
    { trackName: 'End of the World', albumName: 'Shift' },
    { trackName: 'Keep On Running', albumName: 'Shift' },
    { trackName: 'Who’s Gonna Save Us (Live)', albumName: 'Roll On' },
    { trackName: 'Pictures in the Mirror', albumName: 'Roll On' },
    { trackName: 'Long Live the Weekend', albumName: 'State of Emergency' },
    { trackName: 'What’s on Your Radio', albumName: 'State of Emergency' },
    { trackName: 'One Said to the Other', albumName: 'Modern Artillery' },
    { trackName: 'Tabloid Magazine', albumName: 'Modern Artillery' },
    { trackName: 'Save the Day (Acoustic)', albumName: 'The Living End' },
  ],
  'The Weeknd': [
    { trackName: 'Blinding Lights', albumName: 'Hurry Up Tomorrow (Video Edition)' },
    { trackName: 'Save Your Tears', albumName: 'Hurry Up Tomorrow (Video Edition)' },
    { trackName: 'The Hills', albumName: 'Hurry Up Tomorrow (Video Edition)' },
    { trackName: 'Starboy', albumName: 'Hurry Up Tomorrow (Video Edition)' },
    { trackName: 'Take My Breath', albumName: 'Hurry Up Tomorrow (Video Edition)' },
    { trackName: 'Sacrifice', albumName: 'Hurry Up Tomorrow (Video Edition)' },
    { trackName: 'Out of Time', albumName: 'Hurry Up Tomorrow (Video Edition)' },
    { trackName: 'Open Hearts', albumName: 'Hurry Up Tomorrow (Video Edition)' },
    { trackName: 'Sao Paulo', albumName: 'Hurry Up Tomorrow (Video Edition)' },
    { trackName: 'Die For You', albumName: 'Live At SoFi Stadium' },
    { trackName: 'Call Out My Name', albumName: 'Live At SoFi Stadium' },
    { trackName: 'Wicked Games', albumName: 'Live At SoFi Stadium' },
    { trackName: 'After Hours', albumName: 'Live At SoFi Stadium' },
    { trackName: 'Gasoline', albumName: 'Dawn FM' },
    { trackName: 'How Do I Make You Love Me?', albumName: 'Dawn FM' },
    { trackName: 'Less Than Zero', albumName: 'Dawn FM' },
    { trackName: 'Is There Someone Else?', albumName: 'Dawn FM' },
    { trackName: 'In Your Eyes', albumName: 'After Hours' },
    { trackName: 'Heartless', albumName: 'After Hours' },
    { trackName: 'Faith', albumName: 'After Hours' },
  ],
  Westlife: [
    { trackName: 'Hello My Love', albumName: 'Spectrum' },
    { trackName: 'Better Man', albumName: 'Spectrum' },
    { trackName: 'Dynamite', albumName: 'Spectrum' },
    { trackName: 'My Blood', albumName: 'Spectrum' },
    { trackName: 'Repair', albumName: 'Spectrum' },
    { trackName: 'You Raise Me Up', albumName: '25 - The Ultimate Collection' },
    { trackName: 'Swear It Again', albumName: '25 - The Ultimate Collection' },
    { trackName: 'Flying Without Wings', albumName: '25 - The Ultimate Collection' },
    { trackName: 'My Love', albumName: 'Coast to Coast' },
    { trackName: 'Uptown Girl', albumName: 'Coast to Coast' },
    { trackName: 'I Lay My Love on You', albumName: 'Coast to Coast' },
    { trackName: 'When You’re Looking Like That', albumName: 'Coast to Coast' },
    { trackName: 'Fool Again', albumName: 'Westlife' },
    { trackName: 'If I Let You Go', albumName: 'Westlife' },
    { trackName: 'Seasons in the Sun', albumName: 'Westlife' },
    { trackName: 'Starlight', albumName: 'Wild Dreams' },
    { trackName: 'My Hero', albumName: 'Wild Dreams' },
  ],
  'Green Day': [
    { trackName: 'American Idiot', albumName: 'American Idiot' },
    { trackName: 'Boulevard of Broken Dreams', albumName: 'American Idiot' },
    { trackName: 'Holiday', albumName: 'American Idiot' },
    { trackName: 'Wake Me Up When September Ends', albumName: 'American Idiot' },
    { trackName: 'Jesus of Suburbia', albumName: 'American Idiot' },
    { trackName: 'Basket Case', albumName: 'Dookie' },
    { trackName: 'When I Come Around', albumName: 'Dookie' },
    { trackName: 'Longview', albumName: 'Dookie' },
    { trackName: 'Welcome to Paradise', albumName: 'Dookie' },
    { trackName: 'She', albumName: 'Dookie' },
    { trackName: '21 Guns', albumName: '21st Century Breakdown' },
    { trackName: 'Know Your Enemy', albumName: '21st Century Breakdown' },
    { trackName: 'East Jesus Nowhere', albumName: '21st Century Breakdown' },
    { trackName: 'Last Night on Earth', albumName: '21st Century Breakdown' },
    { trackName: 'Good Riddance (Time of Your Life)', albumName: 'Nimrod' },
    { trackName: 'Hitchin’ a Ride', albumName: 'Nimrod' },
    { trackName: 'Nice Guys Finish Last', albumName: 'Nimrod' },
    { trackName: 'Minority', albumName: 'Warning' },
    { trackName: 'Waiting', albumName: 'Warning' },
    { trackName: 'Brain Stew', albumName: 'Insomniac' },
  ],
  'AC/DC': [
    { trackName: 'Back in Black', albumName: 'Back in Black' },
    { trackName: 'You Shook Me All Night Long', albumName: 'Back in Black' },
    { trackName: 'Shoot to Thrill', albumName: 'Back in Black' },
    { trackName: 'Highway to Hell', albumName: 'Highway to Hell' },
    { trackName: 'Touch Too Much', albumName: 'Highway to Hell' },
    { trackName: 'Girls Got Rhythm', albumName: 'Highway to Hell' },
    { trackName: 'Thunderstruck', albumName: 'The Razors Edge' },
    { trackName: 'Moneytalks', albumName: 'The Razors Edge' },
    { trackName: 'Are You Ready', albumName: 'The Razors Edge' },
    { trackName: 'T.N.T.', albumName: 'High Voltage' },
    { trackName: 'It’s a Long Way to the Top', albumName: 'High Voltage' },
  ],
  'Avril Lavigne': [
    { trackName: 'Complicated', albumName: 'Let Go' },
    { trackName: 'Sk8er Boi', albumName: 'Let Go' },
    { trackName: 'I’m with You', albumName: 'Let Go' },
    { trackName: 'Losing Grip', albumName: 'Let Go' },
    { trackName: 'Mobile', albumName: 'Let Go' },
    { trackName: 'My Happy Ending', albumName: 'Under My Skin' },
    { trackName: 'Don’t Tell Me', albumName: 'Under My Skin' },
    { trackName: 'Nobody’s Home', albumName: 'Under My Skin' },
    { trackName: 'He Wasn’t', albumName: 'Under My Skin' },
    { trackName: 'Girlfriend', albumName: 'The Best Damn Thing' },
    { trackName: 'When You’re Gone', albumName: 'The Best Damn Thing' },
    { trackName: 'Innocence', albumName: 'The Best Damn Thing' },
    { trackName: 'What the Hell', albumName: 'Goodbye Lullaby' },
    { trackName: 'Wish You Were Here', albumName: 'Goodbye Lullaby' },
  ],
  'Ed Sheeran': [
    { trackName: 'Shape of You', albumName: '÷ (Divide)' },
    { trackName: 'Perfect', albumName: '÷ (Divide)' },
    { trackName: 'Castle on the Hill', albumName: '÷ (Divide)' },
    { trackName: 'Galway Girl', albumName: '÷ (Divide)' },
    { trackName: 'Thinking Out Loud', albumName: '× (Multiply)' },
    { trackName: 'Photograph', albumName: '× (Multiply)' },
    { trackName: 'Sing', albumName: '× (Multiply)' },
    { trackName: 'Bad Habits', albumName: '= (Equals)' },
    { trackName: 'Shivers', albumName: '= (Equals)' },
    { trackName: 'Azizam', albumName: 'Play' },
  ],
  'Vance Joy': [
    { trackName: 'Georgia', albumName: 'Dream Your Life Away' },
    { trackName: 'Mess Is Mine', albumName: 'Dream Your Life Away' },
    { trackName: 'Clarity', albumName: 'In Our Own Sweet Time' },
  ],
  'Shawn Mendes': [
    { trackName: 'Treat You Better', albumName: 'Illuminate' },
    { trackName: 'Mercy', albumName: 'Illuminate' },
    { trackName: 'There’s Nothing Holdin’ Me Back', albumName: 'Illuminate' },
    { trackName: 'Ruin', albumName: 'Illuminate' },
    { trackName: 'In My Blood', albumName: 'Shawn Mendes' },
    { trackName: 'Lost in Japan', albumName: 'Shawn Mendes' },
    { trackName: 'Nervous', albumName: 'Shawn Mendes' },
    { trackName: 'If I Can’t Have You', albumName: 'Shawn Mendes' },
    { trackName: 'Wonder', albumName: 'Wonder' },
    { trackName: 'Monster', albumName: 'Wonder' },
    { trackName: 'Something Big', albumName: 'Handwritten' },
  ],
  'Backstreet Boys': [
    { trackName: 'I Want It That Way', albumName: 'Millennium' },
    { trackName: 'Larger Than Life', albumName: 'Millennium' },
    { trackName: 'Show Me the Meaning of Being Lonely', albumName: 'Millennium' },
    { trackName: 'Everybody (Backstreet’s Back)', albumName: 'Backstreet’s Back' },
    { trackName: 'As Long as You Love Me', albumName: 'Backstreet’s Back' },
    { trackName: 'Incomplete', albumName: 'Never Gone' },
    { trackName: 'Drowning', albumName: 'The Hits - Chapter One' },
  ],
  ABBA: [
    { trackName: 'Dancing Queen', albumName: 'ABBA Gold: Greatest Hits (40th Anniversary Edition)' },
    { trackName: 'Mamma Mia', albumName: 'ABBA Gold: Greatest Hits (40th Anniversary Edition)' },
    { trackName: 'Gimme! Gimme! Gimme!', albumName: 'ABBA Gold: Greatest Hits (40th Anniversary Edition)' },
    { trackName: 'The Winner Takes It All', albumName: 'ABBA Gold: Greatest Hits (40th Anniversary Edition)' },
    { trackName: 'Take a Chance on Me', albumName: 'ABBA Gold: Greatest Hits (40th Anniversary Edition)' },
  ],
  'The Goo Goo Dolls': [
    { trackName: 'Black Balloon', albumName: 'Dizzy Up the Girl' },
  ],
  "μ's": [
    { trackName: 'Snow halation', albumName: "μ's Best Album Best Live! Collection II" },
    { trackName: 'Bokura wa Ima no Naka de', albumName: "μ's Best Album Best Live! Collection II" },
    { trackName: 'Start:Dash!!', albumName: "μ's Best Album Best Live! Collection II" },
    { trackName: 'Natsuiro Egao de 1,2,Jump!', albumName: "μ's Best Album Best Live!" },
    { trackName: 'Mogyutto "love" de Sekkinchuu!', albumName: "μ's Best Album Best Live!" },
    { trackName: 'Kaguya no Shiro de Odoritai', albumName: 'Love Live! Solo Live' },
    { trackName: 'Angelic Angel', albumName: 'The School Idol Movie Soundtrack' },
  ],
  'Boyz II Men': [
    { trackName: 'Motownphilly', albumName: 'Cooleyhighharmony' },
    { trackName: 'On Bended Knee', albumName: 'II' },
    { trackName: 'Water Runs Dry', albumName: 'II' },
  ],
  'Billy Joel': [
    { trackName: 'Vienna', albumName: 'The Stranger' },
    { trackName: 'Uptown Girl', albumName: 'An Innocent Man' },
  ],
  Coldplay: [
    { trackName: 'Viva La Vida', albumName: 'Viva La Vida' },
    { trackName: 'Yellow', albumName: 'Parachutes' },
    { trackName: 'Fix You', albumName: 'X&Y' },
    { trackName: 'The Scientist', albumName: 'A Rush of Blood to the Head' },
    { trackName: 'Clocks', albumName: 'A Rush of Blood to the Head' },
    { trackName: 'A Sky Full of Stars', albumName: 'Ghost Stories' },
  ],
  Adele: [
    { trackName: 'Rolling in the Deep', albumName: '21' },
    { trackName: 'Someone Like You', albumName: '21' },
    { trackName: 'Set Fire to the Rain', albumName: '21' },
    { trackName: 'Hello', albumName: '25' },
    { trackName: 'When We Were Young', albumName: '25' },
    { trackName: 'Easy On Me', albumName: '30' },
  ],
};

// Monthly weight profiles (Jan..Nov, index 0..10) ensuring each month's #1 artist matches Apple Music Replay 2026:
// Jan: The Weeknd | Feb: OneRepublic | Mar: Charlie Puth | Apr: OneRepublic | May: OneRepublic
// Jun: The Living End | Jul: The Living End | Aug: The Living End | Sep..Nov: Carly Rae Jepsen
const ARTIST_MONTH_WEIGHTS: Record<string, number[]> = {
  'The Weeknd':        [42, 3,  4,  3,  3,  3,  3,  3,  3,  3,  3],
  OneRepublic:         [4,  36, 4,  38, 36, 3,  3,  3,  3,  3,  3],
  'Charlie Puth':      [3,  3,  40, 2,  3,  3,  3,  3,  3,  3,  3],
  'The Living End':    [3,  3,  3,  3,  3,  34, 34, 34, 3,  3,  3],
  'Carly Rae Jepsen':  [2,  2,  2,  2,  2,  3,  4,  4,  36, 38, 36],
};

const DEFAULT_MONTH_WEIGHTS = [9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 10];

// Evening / commute listening distribution matching a balanced personal profile
const HOUR_BUCKETS = [22, 22, 23, 21, 21, 20, 19, 18, 17, 15, 13, 12, 9, 8, 8, 0];

function createSeededRng(seed = 20261202) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function topSongTotalMs(entry: ReplayTrackEntry): number {
  if (entry.rank === 1) return 37_260_000; // 621 min
  if (entry.rank === 2) return 33_000_000; // 550 min
  if (entry.rank === 101) return 8_400_000; // 140 min (Curiosity)
  return entry.plays * 186_000 + (101 - entry.rank) * 5_000;
}

function allocatePlaysAcrossMonths(
  plays: number,
  weights: number[],
  peakMonth?: number
): number[] {
  const counts = new Array<number>(11).fill(0);
  if (peakMonth !== undefined && peakMonth >= 0 && peakMonth < 11) {
    const peakCount = Math.min(plays, Math.max(Math.ceil(plays * 0.72), plays - 15));
    counts[peakMonth] = peakCount;
    let remaining = plays - peakCount;
    let cursor = 0;
    while (remaining > 0) {
      const m = cursor % 11;
      if (m !== peakMonth) {
        counts[m]++;
        remaining--;
      }
      cursor++;
    }
    return counts;
  }

  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  let assigned = 0;
  const remainders: { month: number; frac: number }[] = [];

  for (let m = 0; m < 11; m++) {
    const exact = (plays * weights[m]) / totalWeight;
    const whole = Math.floor(exact);
    counts[m] = whole;
    assigned += whole;
    remainders.push({ month: m, frac: exact - whole });
  }

  remainders.sort((a, b) => b.frac - a.frac);
  let leftover = plays - assigned;
  for (let i = 0; i < remainders.length && leftover > 0; i++) {
    counts[remainders[i].month]++;
    leftover--;
  }
  return counts;
}

interface InternalTrackAllocation {
  trackName: string;
  artistName: string;
  albumName: string;
  plays: number;
  totalMs: number;
  peakMonth?: number;
}

/**
 * Generates deterministic Apple Music Replay 2026 records matching the user's
 * Top 20 Artists (exact minutes), Top 100 Songs (exact plays & order),
 * Top 3 Albums, and Jan–Nov Monthly #1 Champions.
 */
export function buildDemoRecords(): PlayRecord[] {
  const rng = createSeededRng(20261202);
  const allocations: InternalTrackAllocation[] = [];
  const soloMsByArtist = new Map<string, number>();

  // 1. Add Top 100 songs + Nov #1 song
  const fixedTracks = [...TOP_SONGS_2026, NOVEMBER_CHAMPION_TRACK];
  for (const entry of fixedTracks) {
    const totalMs = topSongTotalMs(entry);
    allocations.push({
      trackName: entry.trackName,
      artistName: entry.artistName,
      albumName: entry.albumName,
      plays: entry.plays,
      totalMs,
      peakMonth: entry.peakMonth,
    });
    soloMsByArtist.set(entry.artistName, (soloMsByArtist.get(entry.artistName) ?? 0) + totalMs);
  }

  // 2. Add non-Top-20 Replay Top Album representatives (well below #20 Adele's 581 min)
  allocations.push(
    {
      trackName: 'Unshatter',
      artistName: 'LINKIN PARK',
      albumName: 'Unshatter Film Soundtrack (Live)',
      plays: 8,
      totalMs: 1_620_000, // 27 min
    },
    {
      trackName: 'APT.',
      artistName: 'ROSÉ',
      albumName: 'rosie',
      plays: 6,
      totalMs: 1_140_000, // 19 min
    }
  );

  // 3. Distribute remaining exact ms for each Top 20 Artist across real catalog tracks
  for (const artistSpec of TOP_20_ARTISTS_2026) {
    const targetMs = artistSpec.minutes * 60_000;
    const alreadyMs = soloMsByArtist.get(artistSpec.artistName) ?? 0;
    const remainingMs = targetMs - alreadyMs;
    if (remainingMs <= 0) continue;

    const fillers = ARTIST_CATALOG_FILLERS[artistSpec.artistName] ?? [];
    if (fillers.length === 0) continue;

    const baseTrackMs = Math.floor(remainingMs / fillers.length);
    const remainderMs = remainingMs - baseTrackMs * fillers.length;

    fillers.forEach((filler, idx) => {
      const trackMs = baseTrackMs + (idx === fillers.length - 1 ? remainderMs : 0);
      // Keep every filler strictly under rank 101's 45 plays and 8,400,000 ms
      const plays = Math.min(43, Math.max(8, Math.round(trackMs / 195_000)));
      allocations.push({
        trackName: filler.trackName,
        artistName: artistSpec.artistName,
        albumName: filler.albumName,
        plays,
        totalMs: trackMs,
      });
    });
  }

  // 4. Expand allocations into timestamped PlayRecords across Jan–Nov 2026
  const records: PlayRecord[] = [];
  let recordIdx = 0;

  for (const item of allocations) {
    const weights = ARTIST_MONTH_WEIGHTS[item.artistName] ?? DEFAULT_MONTH_WEIGHTS;
    const monthCounts = allocatePlaysAcrossMonths(item.plays, weights, item.peakMonth);

    const basePlayMs = Math.floor(item.totalMs / item.plays);
    const playRemainderMs = item.totalMs - basePlayMs * item.plays;
    let emittedForTrack = 0;

    for (let monthIdx = 0; monthIdx < 11; monthIdx++) {
      const countInMonth = monthCounts[monthIdx];
      for (let k = 0; k < countInMonth; k++) {
        emittedForTrack++;
        const isLast = emittedForTrack === item.plays;
        const msPlayed = basePlayMs + (isLast ? playRemainderMs : 0);

        const day = 1 + ((Math.floor(rng() * 28) + k * 3 + monthIdx) % 28);
        const hour = HOUR_BUCKETS[Math.floor(rng() * HOUR_BUCKETS.length)];
        const minute = Math.floor(rng() * 60);
        const second = Math.floor(rng() * 60);
        const playedAt = new Date(2026, monthIdx, day, hour, minute, second).getTime();

        records.push({
          id: `demo_am_${recordIdx++}`,
          trackName: item.trackName,
          artistName: item.artistName,
          albumName: item.albumName,
          playedAt,
          msPlayed,
          source: 'apple_music',
          skipped: false,
          datasetId: 'demo_apple_music',
        });
      }
    }
  }

  return records.sort((a, b) => b.playedAt - a.playedAt);
}
