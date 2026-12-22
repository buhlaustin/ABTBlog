# Talent directory

Every new studio starts with 1,500 distinct professionals. Career and all Sandbox scenarios use the same 800 actors, 400 directors and 300 writers. Blank Slate starts without competitors. Old custom scenario settings for population are ignored.

**Talent** shows the full directory in groups of 50. Search by name with or without accents, filter by profession and availability, or sort by name, popularity, skill or fee. Hiring lists also support name search. The directory includes booked talent, while production forms enforce availability, commitments and options.

## Names and simulation

The offline roster combines curated screen credits with names cross-referenced against [Wikipedia movie data](https://github.com/prust/wikipedia-movie-data) and [TMDB 5000 credits](https://github.com/krish-sangulle/Movie_Recommendation_dataset/blob/main/tmdb_5000_credits.csv). This product uses the TMDB API data but is not endorsed or certified by TMDB. No game-time API, headshots or biographies are needed.

Each name occupies one playable profession even if the person has credits in several fields. Acting award categories are stored with the roster entries. Ages, attributes, fees, availability, credits, awards, relationships and news are part of the fictional simulation. The starting list is the same in every historical year. Retirement continues to introduce fictional replacements over long careers.

Existing saves keep their prior professionals, including custom entries and fictional names. The first load adds missing real names once, preserving IDs, contracts, casting history and the simulation's random sequence. This means older worlds may contain more than 1,500 people.

## Checks

Run `npm run test:studio-empire` for roster counts, uniqueness, save migration and production with hires from the end of each list. Run `node scripts/studio-roster-smoke.mjs http://localhost:3000` against the served game for mobile search, paging, agreements and writer hiring.

## Starting profiles and careers

Starting popularity estimates public recognition, skill estimates craft and reputation reflects industry standing. Profiles combine editorial judgments with billing, genre and credit patterns from the sources above, [TMDB film metadata](https://github.com/krish-sangulle/Movie_Recommendation_dataset/blob/main/tmdb_5000_movies.csv) and [historical Academy Awards](https://github.com/awgeezrick/Preparing-Oscars-Data-For-SQLlite/blob/HEAD/academy_awards.csv). Coverage varies by era and market. Ages and asking fees are game estimates. Both specialties affect film production, with a smaller bonus for secondary matches.

Returning saves lack the original random ratings. The one-time update estimates progress from completed releases and awards, retaining higher existing values for credited talent. Signed terms, options, custom edits and retirement timelines remain in place. Future career changes are applied normally.
