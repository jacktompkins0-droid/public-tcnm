// sermons.js — the morning messages at Hill Country Fellowship, Austin (church.js). Written for the game (Michael,
// 9 Dec 2026): short, kind and family-friendly, one for each morning, round and round. They are spoken by the game's
// own made-up pastor, Pastor Sam; they are not any real church's or real pastor's words. Bible verses are from the
// King James Version (public domain) or told in our own words.
//
// Each sermon: { id, title, verse, lines: [ 'one sentence or two', ... ] }. A line is what the voice says in one go
// and what the captions show; keep each under about 30 words so the browser's voice never cuts out mid-line.

export const PASTOR = 'Pastor Sam';
export const CHURCH = 'Hill Country Fellowship';

const WELCOME = [
  'Good morning, everybody, and welcome to Hill Country Fellowship!',
  'If this is your first time here, we are so glad you came. Grab a coffee or a hot chocolate in the lobby after the service.',
  'And if you are listening on your phone, out on a train or in an airport somewhere, good morning to you too.',
];
const GOODBYE = [
  'Let\'s pray together.',
  'Thank you, God, for this morning, for this city and for everyone here. Help us to carry what we heard today out into the week. Amen.',
  'Have a wonderful day, everybody. See you tomorrow morning at nine!',
];

export const SERMONS = [
  {
    id: 'samaritan', title: 'Be the Neighbour', verse: 'Luke 10:25-37',
    lines: [
      'This morning we are looking at a story Jesus told, about a man walking down a lonely road from Jerusalem to Jericho.',
      'Robbers jumped him, took everything he had, and left him hurt by the side of the road.',
      'A little later, a priest came walking by. He saw the man, and he crossed over to the other side of the road.',
      'Then another man came by, someone who worked at the temple. He looked, and he walked on past too.',
      'And then came a Samaritan. Now, in those days, Samaritans and the people listening to Jesus did not get along at all.',
      'But the Samaritan stopped. He knelt down, he cleaned the man\'s cuts, he put him on his own donkey and took him to an inn.',
      'He even paid the innkeeper and said, look after him, and if it costs more, I will pay you when I come back.',
      'Jesus finished the story with a question. Which of the three was a neighbour to the man who was hurt?',
      'The answer is easy, right? The one who showed him mercy. And Jesus said: go, and do thou likewise.',
      'Here is the thing I love about this story. Being a neighbour is not about where you live. It is about what you do.',
      'Maybe this week there is a kid at school sitting by himself at lunch. You could be the one who sits down next to him.',
      'Maybe someone drops their books, or gets lost at the station, or just needs somebody to say, hey, are you okay?',
      'You do not need a donkey or an inn. You just need to notice, and to stop.',
      'So my challenge for you this week is simple. Look for one person who needs a neighbour, and be that neighbour.',
    ],
  },
  {
    id: 'mustard', title: 'Small Seeds, Big Trees', verse: 'Matthew 13:31-32',
    lines: [
      'Have you ever seen a mustard seed? It is tiny. About as big as the dot at the end of a sentence.',
      'Jesus said the kingdom of heaven is like a mustard seed. It is the least of all seeds, but when it grows, it becomes a tree, and the birds come and lodge in its branches.',
      'Think about that. Something so small you could lose it in your pocket grows into something birds can live in.',
      'A lot of us think the things we do are too small to matter. One kind word. One prayer. One time helping out at home without being asked.',
      'But God loves to take small things and make them grow.',
      'Every big tree in the Hill Country started as a seed somebody could hardly see. Every great railroad started with one short piece of track.',
      'When you are kind to someone today, you might never see what grows from it. That is okay. You planted the seed.',
      'So do not wait until you can do something huge. Plant a small seed today, and trust God with the growing.',
      'Say a thank you. Share your snack. Text your grandma. Pick up the piece of rubbish nobody else picks up.',
      'Small seeds. Big trees. That is how God works.',
    ],
  },
  {
    id: 'loaves', title: 'Five Loaves and Two Fish', verse: 'John 6:1-14',
    lines: [
      'One day a huge crowd followed Jesus out into the countryside. Thousands of people. And by the afternoon, everybody was hungry.',
      'The disciples looked around and said, there is no way. We could never buy enough bread for all these people.',
      'Then Andrew said, well, there is a boy here with five barley loaves and two small fishes. But what are they among so many?',
      'I love this boy. We do not even know his name. He had his lunch, and he was willing to give it.',
      'Jesus took the bread, gave thanks, and handed it out. And then the fish. And everybody ate as much as they wanted.',
      'And when they were done, they picked up twelve baskets of leftovers. From one boy\'s lunch!',
      'Sometimes we look at a big problem and we think, what I have is not enough. I am too young. I am too small.',
      'But Jesus did not ask the boy to feed five thousand people. He only asked him to bring what he had.',
      'You have something to bring too. Maybe it is a talent for drawing, or building, or making people laugh. Maybe it is just your time.',
      'When you give what you have, even if it seems small, God can do more with it than you could ever imagine.',
      'So this week, ask yourself: what is in my lunchbox? And who could I share it with?',
    ],
  },
  {
    id: 'david', title: 'Brave Like David', verse: '1 Samuel 17',
    lines: [
      'Today\'s story is one of the most famous ever told: David and Goliath.',
      'Goliath was a giant warrior, about nine feet tall, with heavy armour and a huge spear. Every day he shouted at the army of Israel, and every day they were scared.',
      'Then along came David. He was just a young shepherd, bringing lunch to his big brothers.',
      'And David said, why is everyone so afraid? God has helped me before, and God will help me now.',
      'The king tried to give David his armour, but it was way too big. David could hardly walk in it! So he took it off.',
      'He went with what he knew: his sling, and five smooth stones from the brook.',
      'And you know how it ends. One stone, and the giant fell down.',
      'Now, most of us will never face a nine foot giant. But we all face things that feel like giants.',
      'A big test. A new school. Trying out for a team. Saying sorry when it is really hard to say.',
      'Being brave does not mean you are not scared. David was probably a little scared too. Being brave means you trust God and you step forward anyway.',
      'And notice that David did not try to be somebody else. He did not wear the king\'s armour. He used the gifts he already had.',
      'So when your giant shows up this week, remember: you are not alone, and you do not have to be anybody but you.',
    ],
  },
  {
    id: 'thanks', title: 'The One Who Came Back', verse: 'Luke 17:11-19',
    lines: [
      'One day, ten men who were very sick came to Jesus. They stood far off, because of their sickness, and called out, Jesus, master, have mercy on us!',
      'And Jesus healed all ten of them. All ten!',
      'But only one of them came running back. He fell down at Jesus\'s feet and said thank you, with a loud voice.',
      'And Jesus asked, were there not ten cleansed? But where are the nine?',
      'It is so easy to forget to say thank you. I forget too. We get what we wanted, and we run off to the next thing.',
      'But saying thank you does something special. It helps us notice all the good things that are already around us.',
      'Here is something to try. Tonight before you go to sleep, think of three things you are thankful for from today.',
      'It might be a good breakfast. A friend who made you laugh. A train ride with a great view. Somebody who helped you.',
      'And then, if you can, tell somebody thank you out loud. Your mum, your dad, your teacher, the bus driver.',
      'Be the one who comes back. Be the one who says thank you.',
    ],
  },
  {
    id: 'race', title: 'Run Your Race', verse: 'Hebrews 12:1',
    lines: [
      'I know a lot of you love racing. The cars down at the circuit, the trains on the main line, all of it.',
      'Well, the Bible talks about racing too. It says: let us run with patience the race that is set before us.',
      'Every racing driver knows a race is not won on the first corner. It is a long race, and you have to keep going, lap after lap.',
      'Sometimes you make a mistake. You lock up a tyre, or you go a bit wide. The good drivers do not give up. They get back on line and keep pushing.',
      'And here is another thing. No driver wins alone. There is a whole team behind them: engineers, mechanics, the crew doing the pit stop in two seconds.',
      'Your life is like that too. God is with you on every lap, and he gives you people to be your pit crew: your family, your friends, your church.',
      'The verse also says we are surrounded by a great cloud of witnesses. That is like a grandstand full of people cheering you on!',
      'So if you had a tough week, if you made a mistake, do not park the car. Come into the pits, get fresh tyres, and head back out.',
      'Run your race with patience, keep your eyes on the finish, and remember you have a whole team cheering for you.',
    ],
  },
  {
    id: 'prodigal', title: 'Always Welcome Home', verse: 'Luke 15:11-32',
    lines: [
      'Jesus told a story about a father who had two sons.',
      'The younger son said, Dad, give me my share of everything now. And he took the money and went far away, and spent it all.',
      'Then times got hard. He ended up looking after pigs, so hungry he wanted to eat the pigs\' food.',
      'And he thought, even the workers at my father\'s house have plenty to eat. I will go home and say I am sorry.',
      'So he started the long walk home, practising his sorry speech the whole way.',
      'But when he was still a great way off, his father saw him. And the father ran. He ran down the road and hugged his son.',
      'The son started his speech, but the father was already calling out, bring the best robe! Let\'s have a party! My son is home!',
      'This story tells us what God is like. When we mess up, God does not stand there with his arms folded. He runs to meet us.',
      'And it reminds us how to treat each other too. When a friend says sorry, we can be quick to forgive, like that father.',
      'Everybody makes mistakes. Everybody. But nobody is ever too far away to come home.',
      'So if there is something you need to say sorry for this week, say it. And if someone says sorry to you, give them a big welcome home.',
    ],
  },
];

// the whole service as one list of spoken lines: welcome, today's title and verse, the message, the prayer
export function serviceLines(s) {
  return [
    ...WELCOME,
    `Today's message is called ${s.title}, and you can find it in ${s.verse.replace(/:/, ', verse ').replace(/-/, ' to ')}.`,
    ...s.lines,
    ...GOODBYE,
  ];
}
// about how long the voice takes to say a line, in real seconds (about 150 words a minute, and a breath after)
export function lineSeconds(line) {
  const words = String(line).trim().split(/\s+/).length;
  return words / 2.5 + 0.7;
}
// which sermon on which morning: day 0, 1, 2 ... go round the list
export function sermonForDay(day) {
  const n = SERMONS.length;
  return SERMONS[((Math.floor(day) % n) + n) % n];
}
