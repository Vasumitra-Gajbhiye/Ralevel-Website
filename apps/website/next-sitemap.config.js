/** @type {import('next-sitemap').IConfig} */
module.exports = {
  siteUrl: "https://ralevel.com",
  generateRobotsTxt: true,
  sitemapSize: 7000,
  // Pages built per request are not discovered from the build output.
  additionalPaths: async (config) => [await config.transform(config, "/notes")],
  exclude: [
    "/admin*",
    "/auth*",
    "/canceled",
    "/dashboard",
    "/flashcards/review",
    "/playground*",
    "/practice*",
    "/profile*",
    "/revision-notes/off",
    "/scholarships/saved",
    "/study",
    "/success",
    "/tasks*",
    "/testBuild",
  ],
};
