const TelegramBot = require('node-telegram-bot-api');
const { NlpManager } = require('node-nlp');
const request = require('request');

const token = '8442714733:AAERXnB9v_mb4SqxPa-3m-rJVSsuvEgJDyg';
const bot = new TelegramBot(token, { polling: true });


const manager = new NlpManager({ languages: ['en'], forceNER: true });


async function trainNLP() {
  
  manager.addDocument('en', 'find %movie%', 'movie.search');
  manager.addDocument('en', 'search %movie%', 'movie.search');
  manager.addDocument('en', 'show me %movie%', 'movie.search');
  manager.addDocument('en', 'tell me about %movie%', 'movie.search');
  manager.addDocument('en', 'get info about %movie%', 'movie.search');
  manager.addDocument('en', 'movie %movie%', 'movie.search');
  
  
  manager.addDocument('en', 'hello', 'greeting');
  manager.addDocument('en', 'hi', 'greeting');
  manager.addDocument('en', 'hey', 'greeting');
  manager.addDocument('en', 'start', 'greeting');
  

  manager.addDocument('en', 'help', 'help');
  manager.addDocument('en', 'what can you do', 'help');
  manager.addDocument('en', 'commands', 'help');
  

  manager.addAnswer('en', 'greeting', 'Hello! 🎬 I\'m your movie bot. Just type a movie name to get details!');
  manager.addAnswer('en', 'help', 'I can help you find movie information! 🍿\nJust type:\n• Movie name directly: "Inception"\n• "Find RRR"\n• "Tell me about baahubali"');
  
  await manager.train();
  manager.save();
  console.log('NLP trained successfully!');
}

function searchMovie(movieName) {
  return new Promise((resolve, reject) => {
    const url = `http://www.omdbapi.com/?t=${encodeURIComponent(movieName)}&apikey=990003d7`;
    request(url, (error, response, body) => {
      if (error) {
        reject(error);
        return;
      }
      try {
        const data = JSON.parse(body);
        resolve(data);
      } catch (e) {
        reject(e);
      }
    });
  });
}

async function sendMovieInfo(chatId, movieData, sentiment) {
  if (movieData.Response === 'True') {
    if (movieData.Poster !== 'N/A') {
      await bot.sendPhoto(chatId, movieData.Poster);
    }
    
    let responsePrefix = '';
    if (sentiment > 0.3) {
      responsePrefix = 'Great choice! 🌟\n';
    } else if (sentiment < -0.1) {
      responsePrefix = 'Hope you enjoy this one! 😊\n';
    }
    
    const movieInfo = `${responsePrefix}🎬 *${movieData.Title}* (${movieData.Year})

🎭 *Genre:* ${movieData.Genre}
🎪 *Director:* ${movieData.Director}
🎨 *Actors:* ${movieData.Actors}
📅 *Released:* ${movieData.Released}
⭐ *IMDB Rating:* ${movieData.imdbRating}/10
⏱️ *Runtime:* ${movieData.Runtime}

📝 *Plot:* ${movieData.Plot}`;

    await bot.sendMessage(chatId, movieInfo, { parse_mode: 'Markdown' });
    
  } else {
    await bot.sendMessage(chatId, `Sorry, "${movieData.Error}" 😔\nTry checking the spelling or use a different title!`);
  }
}


bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const userText = msg.text;
  
  try {
    const response = await manager.process('en', userText);
    const intent = response.intent;
    const sentiment = response.sentiment.score;
    const entities = response.entities;
    
    console.log(`Intent: ${intent}, Sentiment: ${sentiment}`);
    
    switch (intent) {
      case 'greeting':
        await bot.sendMessage(chatId, response.answer);
        break;
        
      case 'help':
        await bot.sendMessage(chatId, response.answer);
        break;
        
      case 'movie.search':
        let movieName = '';
        if (entities.length > 0) {
          const movieEntity = entities.find(e => e.entity === 'movie');
          movieName = movieEntity ? movieEntity.sourceText : userText;
        } else {
          movieName = userText;
        }
        
        
        movieName = movieName.replace(/^(find|search|show me|tell me about|get info about|movie)\s+/i, '').trim();
        
        const movieData = await searchMovie(movieName);
        await sendMovieInfo(chatId, movieData, sentiment);
        break;
        
      default:
        if (response.score < 0.5) {
          const movieData = await searchMovie(userText);
          if (movieData.Response === 'True') {
            await sendMovieInfo(chatId, movieData, sentiment);
          } else {
            await bot.sendMessage(chatId, 
              `🤔 I couldn't find "${userText}". \n\nTry:\n• Check spelling\n• Use full movie title\n• Type "help" for more options`
            );
          }
        } else {
          await bot.sendMessage(chatId, "I'm not sure what you mean. Type a movie name or 'help' for assistance! 🎬");
        }
        break;
    }
    
  } catch (error) {
    console.error('Error:', error);
    await bot.sendMessage(chatId, 'Oops! Something went wrong 😅 Please try again.');
  }
});

(async () => {
  await trainNLP();
  console.log('🎬 Movie Bot with NLP is running!');
})();
