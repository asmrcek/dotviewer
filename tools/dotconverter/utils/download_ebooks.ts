import {exec} from "child_process";
import path from "path";

const pages =
  [
    ["https://medium.com/@bryantheastronaut/ok-here-we-go-b9f683c5a00c", "MERN_stack"],
    ["https://blog.risingstack.com/node-hero-node-js-authentication-passport-js/", "node-hero-node-js-authentication-passport-js"],
    ["https://blog.risingstack.com/node-js-database-tutorial/", "node-js-database-tutorial"],
    ["", "10-react-mini-patterns"],
    ["", "how-to-break-into-tech-job-hunting-and-interviews"],
    ["", "learnxinyminutes-rust"],
    ["", "learnxinyminutes-powershell"],
    ["", "learnxinyminutes-git"],
    ["", "learnxinyminutes-xml"],
    ["", "learnxinyminutes-typescript"],
    ["", "learnxinyminutes-sass"],
    ["", "learnxinyminutes-python3"],
    ["", "learnxinyminutes-ocaml"],
    ["", "learnxinyminutes-cSharp"],
    ["", "learnxinyminutes-c"],
    ["", "learnxinyminutes-cpp"],
    ["", "learnxinyminutes-css"],
    ["", "What every computer science major should know"],
    ["", "learnxinyminutes-javascript"],
    ["", "http_protocol_every_web_developer_must_know_part3-other"],
    ["", "you-dont-know-anything-about-regular-expressions-a-complete-guide"],
    ["", "a-beginners-guide-to-http-and-rest"],
    ["", "best-practices-when-working-with-sensitive-data-securing-your-server"],
    ["", "code-your-first-api-with-nodejs-and-express-understanding-rest-apis"],
    ["", "http_protocol_every_web_developer_must_know_part2"],
    ["", "http_protocol_every_web_developer_must_know_part1"],
  ];

const outputDir = "E:\\books\\programming\\new_web_06_2019\\new";

for (const page of pages)
{
  const outputPathForPage = path.join (outputDir);

  const chromeLocation = "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe";
  const execCommand = `${chromeLocation} --headless --print-to-pdf="${outputPathForPage}" ${page}`;

  exec (execCommand, (error, stdout, stderr) =>
  {
    if (error)
    {
      console.error(`\nDetailed error info: ${error}`);

      process.exit(1);
    }
  });
}
