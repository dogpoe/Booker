# roman.pdf'ten, kopyalamaya izin vermeyen bir kopya üretir (yalnız yazdırma açık).
import sys
from pypdf import PdfReader, PdfWriter
from pypdf.constants import UserAccessPermissions as P
r = PdfReader(sys.argv[1]); w = PdfWriter(clone_from=r)
w.encrypt(user_password="", owner_password="sahip-parolasi", permissions_flag=P.PRINT, algorithm="RC4-128")
w.write(sys.argv[2])
