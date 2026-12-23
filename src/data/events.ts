export interface Event {
  id: string;
  name: string;
  poster: string;
  date: string;
  time: string;
  venue: string;
  club: string;
  description: string;
}

export const events: Event[] = [
  {
    id: 'hackx-2027',
    name: 'HackX 2027',
    poster:
      'https://images.pexels.com/photos/6424590/pexels-photo-6424590.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    date: 'Fri, 15 Jan 2027',
    time: '9:00 AM – 9:00 PM',
    venue: 'Innovation Hall, Block C',
    club: 'Coding Club',
    description:
      'A 12-hour hackathon open to all departments. Team up in groups of 2–4 and build something that solves a real campus problem. Mentors from the industry will walk the floor all day, and the top three teams share a prize pool worth ₹30,000. Breakfast, lunch, and unlimited coffee included.',
  },
  {
    id: 'rhythm-night',
    name: 'Rhythm Night',
    poster:
      'https://images.pexels.com/photos/4218027/pexels-photo-4218027.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    date: 'Sat, 23 Jan 2027',
    time: '6:30 PM – 10:00 PM',
    venue: 'Open Air Theatre',
    club: 'Music Club',
    description:
      'The biggest live music night of the semester. The college band kicks things off with a set of original tracks, followed by performances from three guest indie bands. Food stalls open at 5:30 PM outside the theatre. Bring your friends — entry is free with a valid college ID.',
  },
  {
    id: 'robowars-arena',
    name: 'RoboWars Arena',
    poster:
      'https://images.pexels.com/photos/9242834/pexels-photo-9242834.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    date: 'Sat, 6 Feb 2027',
    time: '10:00 AM – 5:00 PM',
    venue: 'Mechanical Workshop, Block B',
    club: 'Robotics Club',
    description:
      'Teams design and build combat robots that battle in a custom-fenced arena. 15 kg and 30 kg weight categories are open this year. Test slots and safety checks happen in the morning, elimination rounds start after lunch. Spectators are welcome; robot pits are open for viewing between rounds.',
  },
  {
    id: 'inter-college-basketball',
    name: 'Inter-College Basketball Cup',
    poster:
      'https://images.pexels.com/photos/11211233/pexels-photo-11211233.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    date: 'Sun, 14 Feb 2027',
    time: '8:00 AM – 6:00 PM',
    venue: 'Main Basketball Court',
    club: 'Sports Club',
    description:
      'Eight colleges, one day, one trophy. The tournament runs knockout format with two 20-minute halves per match. The championship final tips off at 4:30 PM, followed by the trophy presentation. The food court and merch stall stay open all day near the court entrance.',
  },
  {
    id: 'palette-workshop',
    name: 'Palette: A Painting Workshop',
    poster:
      'https://images.pexels.com/photos/8036855/pexels-photo-8036855.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    date: 'Wed, 17 Feb 2027',
    time: '2:00 PM – 5:00 PM',
    venue: 'Fine Arts Studio, Block A',
    club: 'Fine Arts Club',
    description:
      'A hands-on acrylic painting workshop for beginners. A guest artist will guide you step by step from blank canvas to a finished piece you take home. All materials are provided, and no prior painting experience is needed. Seats are limited to 30, so arrive a few minutes early.',
  },
  {
    id: 'summit-x',
    name: 'SummitX: Youth Leadership Conclave',
    poster:
      'https://images.pexels.com/photos/22669860/pexels-photo-22669860.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    date: 'Fri, 26 Feb 2027',
    time: '9:30 AM – 4:30 PM',
    venue: 'Main Auditorium',
    club: 'Literature & Debate Club',
    description:
      'A one-day conclave with four keynote speakers, a student panel, and an open Q&A with founders and community leaders from the city. Topics include careers in tech, entrepreneurship, and leading student communities. Networking tea breaks run between sessions in the foyer.',
  },
];

export function getEventById(id: string | undefined): Event | undefined {
  return events.find((e) => e.id === id);
}
