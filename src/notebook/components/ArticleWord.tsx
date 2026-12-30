import { Text } from "react-native";
import { GERMAN_ARTICLES, type GermanArticle } from "../../german";
import { theme } from "../../theme";

export const articleColors: Record<GermanArticle, string> = {
  der: theme.articleDer,
  die: theme.articleDie,
  das: theme.articleDas,
};
// A name as it is shown ("der Bahnhof"), its article in the color of the
// gender. It goes inside a Text and reads the same as the plain name.
export function ArticleWord({
  name,
  article,
}: {
  name: string;
  article?: string;
}) {
  const found = GERMAN_ARTICLES.find((item) => item === article);
  if (!found || !name.startsWith(`${found} `)) return <>{name}</>;
  return (
    <>
      <Text style={{ color: articleColors[found] }}>{found}</Text>
      {name.slice(found.length)}
    </>
  );
}
