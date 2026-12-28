/** @type {import('next-sitemap').IConfig} */
module.exports = {
  siteUrl: "https://ralevel.com",
  generateRobotsTxt: true,
  sitemapSize: 7000,
  exclude: [
    "/admin*",
    "/auth*",
    "/canceled",
    "/dashboard",
    "/flashcards/review",
    "/playground*",
    "/practice*",
    "/profile*",
    "/scholarships/saved",
    "/study",
    "/success",
    "/tasks*",
    "/testBuild",
  ],
};
