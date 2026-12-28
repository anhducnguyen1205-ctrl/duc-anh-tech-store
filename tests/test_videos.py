import unittest
from unittest.mock import Mock, patch

from fastapi import HTTPException
from backend import videos


def item(title, views=10):
    return dict(id="abcdefghijk", snippet=dict(title=title, channelTitle="Demo",
                liveBroadcastContent="none"), statistics=dict(viewCount=views),
                status=dict(embeddable=True, privacyStatus="public"))


class Reviews(unittest.TestCase):
    def test_match_and_rank(self):
        results = [item("Review Aula F75 Pro"), item("Review Aula F75 v2"),
                   item("Review Aula F75", 20000), item("Đánh giá Aula F75"),
                   item("Aula F75 Shorts"), item("Review Aula F75", 100000)]
        results[-1]["status"]["embeddable"] = False
        ranked = videos.rank_reviews("Bàn phím cơ không dây Aula F75", results)
        self.assertEqual([v["title"] for v in ranked], ["Đánh giá Aula F75", "Review Aula F75"])
        self.assertFalse(videos.rank_reviews("VXE R1 Pro Max", [item("Đánh giá VXE R1 Pro")]))

    def test_links(self):
        for link in ["https://www.youtube.com/watch?v=abcdefghijk&list=demo",
                     "youtube.com/embed/abcdefghijk", "youtu.be/abcdefghijk"]:
            self.assertEqual(videos.video_id(link), "abcdefghijk")
        with self.assertRaises(HTTPException):
            videos.video_id("https://youtube.com.example/embed/abcdefghijk")

    @patch.dict("os.environ", {"YOUTUBE_API_KEY":"test"})
    @patch("backend.videos.requests.get")
    def test_search(self, get):
        responses = [Mock(status_code=200, text=""), Mock(status_code=200, text="")]
        responses[0].json.return_value = {"items":[{"id":{"videoId":"abcdefghijk"}}]}
        responses[1].json.return_value = {"items":[item("Đánh giá Aula F75")]}
        get.side_effect = responses
        self.assertEqual(videos.search_reviews("Aula F75")[0]["id"], "abcdefghijk")
        self.assertEqual(get.call_args_list[0].kwargs["params"]["videoEmbeddable"], "true")

    @patch("backend.videos.requests.get")
    def test_errors(self, get):
        for key, expected in [("", 503), ("test", 429)]:
            get.return_value = Mock(status_code=403, text="quotaExceeded")
            with patch.dict("os.environ", {"YOUTUBE_API_KEY":key}), self.assertRaises(HTTPException) as error:
                videos.search_reviews("Aula F75")
            self.assertEqual(error.exception.status_code, expected)
