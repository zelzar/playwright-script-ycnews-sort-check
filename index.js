
const { firefox } = require("playwright");
const fs = require("fs");
const readline = require("readline");
let toCheck = 100;

//cli argument to set number of articles to check
process.argv.slice(2).forEach((arg, i, arr) => {
  if (arg === "--count" && arr[i + 1]) {
    toCheck = parseInt(arr[i + 1], 10);
  }
});

async function sortHackerNewsArticles(toCheck) {

  // launch browser
  const browser = await firefox.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  // go to Hacker News
  await page.goto("https://news.ycombinator.com/newest",);
  await page.waitForSelector('.athing', { timeout: 3000 });
  let articles = [];
  
  while (articles.length < toCheck) {
    const articleBlock = await page.$$(".athing");
    for (let row of articleBlock) {
      const metaRow = await row.evaluateHandle((el) => el.nextElementSibling);
      const timeElement = await metaRow.$(".age");
      const time = await timeElement.getAttribute("title");

      const titleElement = await row.$('.titleline > a');
      const title = titleElement ? await titleElement.innerText() : 'No title found';
      
      //console.log("time: " + time.split(" ")[0]);
      articles.push({ title:title, time: time.split(" ")[0] });
      if (articles.length >= toCheck) break;
    }
    await Promise.all([
        page.waitForSelector(".athing", { timeout: 3000 }),
        page.click(".morelink"),
      ]);
  }


  console.log("----*--- Validation Check ---*----");
  console.log("Total articles to be checked: " + articles.length);
  let allChecked = true; //flag
  let errors = [];
  for (let i = 0; i < articles.length - 1; i++) {
    if (!(await isNewer(articles[i].time, articles[i + 1].time))) {
      errors.push({
        index1: i+1,
        article1: articles[i],
        index2: i + 2,
        article2: articles[i + 1],
      });

      allChecked = false;
      console.log(`| Validation failed: Article No.${i} is not newer than Article No.${i+1} |`);
      console.log(`  Article ${i+1}: "${articles[i].title}" - ${articles[i].time}`);
      console.log(`  Article ${i+2}: "${articles[i+1].title}" - ${articles[i+1].time}`);
    }
  }
  console.log("----*---- Check  Results ----*----");
  if (allChecked) {
    console.log("🟢 All articles are sorted correctly.");
  } else {
    console.log("🔴 All articles are NOT sorted correctly.");
  }
  console.log("----*------------------------*----");
  
  await browser.close();

  await askToSave(articles, errors);
  process.exit(0);
}

//saving function
function askToSave(articles, errors) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    rl.question("Do you want to save the validation report? (y/n): ", (answer) => {
      if (answer.toLowerCase() === "y") {
        const report = {
          checkedAt: new Date().toISOString(),
          totalArticles: articles.length,
          sortedCorrectly: errors.length === 0,
          errors: errors,
          articles: articles,
        };

        fs.writeFileSync("hn_report.json", JSON.stringify(report, null, 2));
        console.log("🟢 Report saved to hn_report.json");
      } else {
        console.log("🔴 Report not saved.");
      }
      rl.close();
      resolve();
    });
  });
}

//helper function to compare dates
function isNewer(a,b){
    return new Date(a).getTime() >= new Date(b).getTime();
}

(async () => {
  await sortHackerNewsArticles(toCheck);
})();




