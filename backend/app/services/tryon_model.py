import cv2

class TryOnModel:
    def __init__(self):
        # Load RTV or VITON here
        self.model = self.load_model()

    def load_model(self):
        # Example: load RTV weights
        return "loaded_model"

    def infer(self, person_img, cloth_img):
        # Call repo function here
        output = person_img  # replace with real inference
        return output