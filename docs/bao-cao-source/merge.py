import sys
from pathlib import Path
D=Path(__file__).parent;sys.path.insert(0,str(D.parent/'dat_outline_lib'))
import pymupdf as fitz
nam=sys.argv[1]
a=fitz.open(D/(nam+'a.pdf'));b=fitz.open(D/(nam+'b.pdf'));print(len(a),len(b))
b.insert_pdf(a,start_at=0)
b.save(D/(nam+'.pdf'),garbage=4,deflate=True)

