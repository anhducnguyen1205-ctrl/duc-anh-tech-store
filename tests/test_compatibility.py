"""Compatibility checks against the storefront fixtures, without external calls."""
import unittest
from unittest.mock import Mock

from backend import discovery
from backend.seed import PRODUCTS_DATA


PRODUCTS = {int(p["sku"].split("-")[1]): p for p in PRODUCTS_DATA}


class Compatibility(unittest.TestCase):
    def check(self, sku, query, expected, *phrases):
        status, answer, _, _ = discovery.evaluate_local(PRODUCTS[sku], query)
        self.assertEqual(status, expected, (sku, query, answer))
        for phrase in phrases:
            self.assertIn(phrase, answer)
        return answer

    def test_computer_question(self):
        for question in ("có dùng cho máy tính đc k", "may tinh", "sạc máy tính được không?"):
            with self.subTest(question=question):
                answer = self.check(29, question, "need_more_info", "laptop", "USB-C", "PD", "65 W", "Máy bàn", "sạc gốc")
                self.assertNotIn("Bluetooth", answer)
                self.assertEqual(answer.count("?"), 1)
        self.check(29, "dùng cho máy tính bàn được không?", "incompatible", "bộ nguồn")
        self.check(29, "máy tính bảng", "need_more_info", "máy tính bảng")

    def test_laptop_charging_input(self):
        for device in ("laptop", "máy tính có type c", "Lenovo Legion 5 Pro", "laptop có PD không?"):
            self.check(29, device, "need_more_info", "PD", "65 W")
        for device in ("máy chỉ có USB-A", "máy tính chỉ sạc jack tròn", "type-c chỉ truyền dữ liệu",
                       "laptop có type c nhưng ko hỗ trợ sạc PD", "sạc máy tính qua USB A"):
            self.check(29, device, "incompatible", "USB-C")
        self.check(29, "Laptop USB-C PD 65W", "compatible", "65 W", "cáp", "chia công suất")
        self.check(29, "laptop sạc gốc 20V 3,25A", "need_more_info", "65 W", "USB-C")
        self.check(29, "laptop PD 20 V / 3.25 A", "compatible", "65 W")
        self.check(29, "máy yêu cầu tối thiểu 90W", "incompatible", "90 W", "65 W")
        self.check(29, "65w có sạc được laptop 100w không", "need_more_info", "100 W", "65 W", "sạc chậm")
        self.check(29, "sạc laptop 65W và điện thoại cùng lúc", "incompatible", "chia")

    def test_read_product_output_rating(self):
        self.check(27, "laptop USB-C PD 65W", "need_more_info", "30 W", "65 W")
        self.check(30, "laptop USB-C PD 90W", "compatible", "100 W", "90 W")
        self.check(32, "laptop USB-C PD 90W", "compatible", "100 W")
        self.check(29, "iPhone 13", "compatible", "USB-C sang Lightning")
        self.check(25, "iphone13promax", "incompatible", "USB-C")

    def test_input_and_output_ports(self):
        self.check(18, "laptop không có jack 3.5mm chỉ có USB-C", "needs_adapter", "USB-C")
        self.check(18, "khong co jack 3.5mm", "need_more_info", "Lightning")
        self.check(18, "PS5", "compatible", "DualSense")
        self.check(20, "PC chỉ có USB-C, không có Bluetooth hay USB-A", "needs_adapter", "USB-A")
        self.check(23, "máy chỉ có jack 3,5 mm", "need_more_info", "XLR")
        self.check(35, "máy chỉ có USB-A và HDMI", "incompatible", "USB-C")
        self.check(35, "USB-C xuất hình HDMI 4K 60Hz", "incompatible", "30 Hz")

    def test_physical_constraints(self):
        self.check(36, "màn 27 inch 12kg VESA 100x100", "incompatible", "9 kg")
        self.check(39, "49 inch VESA 200x200 7kg", "incompatible", "43 inch", "200×200")
        self.check(36, "27 inch 5kg VESA", "need_more_info", "100×100")
        self.check(36, "27 inch 5kg VESA 75x75", "compatible")
        self.check(42, "Điện thoại USB C rộng 92mm", "incompatible", "85 mm")

    def test_online_answer_respects_catalog(self):
        product = dict(PRODUCTS[29], id=29)
        generate = Mock(return_value={"status": "compatible", "answer": "Cứ có USB-A là sạc được."})
        api = discovery.router(lambda: ([product], 0), generate).routes[0].endpoint
        discovery._COMPAT_CACHE.clear()
        self.addCleanup(discovery._COMPAT_CACHE.clear)
        query = discovery.Device(product_id=29, device="có dùng cho máy tính đc k")
        self.assertEqual(api(query)["source"], "local")
        generate.return_value = {"status": "need_more_info", "answer": "Bạn dùng máy nào?"}
        self.assertIn("65 W", api(query)["answer"])
        generate.return_value["answer"] = "Laptop sạc qua USB-C PD dùng được ở mức 65 W khi sạc riêng. Máy bàn cần nguồn riêng. Máy bạn cần bao nhiêu W?"
        self.assertEqual(api(query)["source"], "gemini")
        product["specs"] = PRODUCTS[27]["specs"]
        self.assertIn("30 W", api(query)["answer"])
