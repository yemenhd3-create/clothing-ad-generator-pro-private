# Experiment only: probes free Hugging Face Spaces for virtual try-on. Not wired into the app.
# Usage: python probe.py person.jpg garment.jpg   (needs: pip install gradio_client)
import sys
from gradio_client import Client, handle_file
person, garment = sys.argv[1], sys.argv[2]
r = Client("levihsu/OOTDiffusion").predict(vton_img=handle_file(person), garm_img=handle_file(garment),
    n_samples=1, n_steps=20, image_scale=2.0, seed=42, api_name="/process_hd")
print("OOTDiffusion:", r[0]["image"])
r = Client("yisol/IDM-VTON").predict(dict={"background": handle_file(person), "layers": [], "composite": None},
    garm_img=handle_file(garment), garment_des="garment", is_checked=True, is_checked_crop=False,
    denoise_steps=30, seed=42, api_name="/tryon")
print("IDM-VTON:", r[0])
