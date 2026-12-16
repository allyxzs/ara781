#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif (820x460): cabine de interpretação
simultânea — vidro, intérprete de fones, placas SQL/PT-BR e a legenda
traduzindo o plano linha a linha no GIF."""
from PIL import Image, ImageDraw, ImageFont
import os

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
W, H = 820, 460

LEGENDAS = [
    "1. lê a tabela pedidos inteira, sem índice…",
    "2. procura os clientes direto no índice…",
    "3. encaixa pedidos e clientes pela chave…",
    "4. ordena por data — vazou para o disco!",
    "⚠ 5 alertas anotados pelo intérprete",
]


def fonte(tam, negrito=False):
    nomes = ["/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf" if negrito
             else "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
             "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
    for n in nomes:
        if os.path.exists(n):
            return ImageFont.truetype(n, tam)
    return ImageFont.load_default()


def cena(quadro=9):
    img = Image.new("RGB", (W, H), (20, 26, 24))
    d = ImageDraw.Draw(img)
    d.text((410, 34), "ARA 781 · Query Explainer", font=fonte(29, True),
           fill=(243, 234, 216), anchor="mm")
    d.text((410, 64), "o plano do banco, traduzido ao vivo na cabine",
           font=fonte(15), fill=(168, 191, 182), anchor="mm")
    # moldura de madeira da cabine
    d.rectangle([50, 86, 770, 386], outline=(109, 84, 58), width=8)
    # vidro com reflexo
    d.rectangle([58, 94, 762, 378], fill=(38, 51, 47))
    for x in range(90, 640, 150):
        d.line([x, 378, x + 90, 94], fill=(52, 68, 63), width=16)
    d.rectangle([50, 86, 770, 386], outline=(109, 84, 58), width=8)
    # placas de idioma
    d.rectangle([84, 112, 196, 146], fill=(31, 122, 92))
    d.text((140, 129), "SQL", font=fonte(19, True), fill=(255, 255, 255), anchor="mm")
    d.rectangle([624, 112, 736, 146], fill=(232, 179, 75))
    d.text((680, 129), "PT-BR", font=fonte(19, True), fill=(34, 34, 34), anchor="mm")
    # sinal NO AR (pisca nos primeiros quadros)
    ligado = quadro % 2 == 0 or quadro >= 6
    d.rounded_rectangle([356, 104, 464, 140], radius=7,
                        fill=(192, 57, 43) if ligado else (42, 21, 18))
    d.text((410, 122), "● NO AR", font=fonte(17, True),
           fill=(255, 255, 255) if ligado else (120, 60, 50), anchor="mm")
    # intérprete: cabeça, fones, microfone
    cx, cy = 410, 238
    d.ellipse([cx - 56, cy - 64, cx + 56, cy + 64], fill=(232, 195, 154))
    d.pieslice([cx - 56, cy - 70, cx + 56, cy + 30], 180, 360, fill=(74, 56, 38))
    d.ellipse([cx - 26, cy - 8, cx - 16, cy + 2], fill=(34, 34, 34))
    d.ellipse([cx + 16, cy - 8, cx + 26, cy + 2], fill=(34, 34, 34))
    d.arc([cx - 20, cy + 18, cx + 20, cy + 46], 15, 165, fill=(138, 90, 58), width=4)
    d.arc([cx - 70, cy - 78, cx + 70, cy + 62], 180, 360, fill=(34, 34, 34), width=12)
    d.rounded_rectangle([cx - 88, cy - 26, cx - 56, cy + 34], radius=14, fill=(34, 34, 34))
    d.rounded_rectangle([cx + 56, cy - 26, cx + 88, cy + 34], radius=14, fill=(34, 34, 34))
    d.rounded_rectangle([cx - 82, cy - 18, cx - 62, cy + 26], radius=9, fill=(192, 57, 43))
    d.rounded_rectangle([cx + 62, cy - 18, cx + 82, cy + 26], radius=9, fill=(192, 57, 43))
    d.line([cx + 72, cy + 34, cx + 40, cy + 74], fill=(34, 34, 34), width=6)
    d.ellipse([cx + 28, cy + 64, cx + 52, cy + 88], fill=(34, 34, 34))
    # mesa + canais
    d.rectangle([58, 336, 762, 378], fill=(74, 56, 38))
    for i in range(3):
        bx = 370 + i * 40
        cor = (232, 179, 75) if i == 1 else (29, 36, 34)
        d.ellipse([bx - 15, 344, bx + 15, 374], fill=cor, outline=(216, 207, 174), width=2)
        d.text((bx, 359), str(i + 1), font=fonte(13, True),
               fill=(34, 34, 34) if i == 1 else (168, 191, 182), anchor="mm")
    # legenda traduzindo (avança com o quadro)
    idx = min(quadro * len(LEGENDAS) // 10, len(LEGENDAS) - 1)
    d.rectangle([90, 398, 730, 440], fill=(13, 15, 14))
    d.text((410, 419), LEGENDAS[idx], font=fonte(17), fill=(243, 234, 216), anchor="mm")
    return img


def main():
    os.makedirs(os.path.join(RAIZ, "assets"), exist_ok=True)
    cena().save(os.path.join(RAIZ, "assets", "print.png"))
    quadros = [cena(q) for q in range(10)]
    quadros[0].save(os.path.join(RAIZ, "assets", "demo.gif"), save_all=True,
                    append_images=quadros[1:], duration=420, loop=0)
    print("print.png e demo.gif gerados")


if __name__ == "__main__":
    main()
